const { MongoClient } = require("mongodb");
const XLSX = require("xlsx");
const path = require("path");

const uri = process.env.MONGODB_URI || "mongodb+srv://kakhiweinrooneykakhidze_db_user:XnInXModwMkw2J3j@gimnazia.zbe8lqs.mongodb.net/school?appName=gimnazia";

async function main() {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db("school");

    const targetCol = "2627year";
    const totalCount = await db.collection(targetCol).countDocuments();
    console.log(`Collection ${targetCol}: ${totalCount} total documents`);

    // Server-side aggregation to find all (student_id, subject_id, date) groups with > 1 doc (pushing only _id to stay well under memory limit)
    console.log("Running MongoDB aggregation to find duplicate groups...");
    const dupGroupIds = await db.collection(targetCol).aggregate([
      {
        $group: {
          _id: {
            student_id: "$student_id",
            subject_id: "$subject_id",
            date: "$date"
          },
          count: { $sum: 1 },
          ids: { $push: "$_id" }
        }
      },
      {
        $match: {
          count: { $gt: 1 }
        }
      }
    ]).toArray();

    console.log(`Aggregation found ${dupGroupIds.length} (student, subject, date) groups with >1 doc.`);

    // Fetch full docs for those IDs in chunks
    const allMatchedIds = dupGroupIds.flatMap(g => g.ids);
    console.log(`Fetching ${allMatchedIds.length} candidate docs...`);
    const docById = new Map();
    const CHUNK = 5000;
    for (let i = 0; i < allMatchedIds.length; i += CHUNK) {
      const chunk = allMatchedIds.slice(i, i + CHUNK);
      const fetched = await db.collection(targetCol).find({ _id: { $in: chunk } }).toArray();
      for (const d of fetched) docById.set(String(d._id), d);
    }

    // Re-group by stringified (student_id, subject_id, date) in case of ObjectId vs String mismatch
    const dupGroupsMap = new Map();
    for (const grp of dupGroupIds) {
      const key = `${String(grp._id.student_id)}_${String(grp._id.subject_id)}_${grp._id.date}`;
      if (!dupGroupsMap.has(key)) {
        dupGroupsMap.set(key, {
          _id: {
            student_id: String(grp._id.student_id),
            subject_id: String(grp._id.subject_id),
            date: grp._id.date
          },
          docs: []
        });
      }
      for (const id of grp.ids) {
        const doc = docById.get(String(id));
        if (doc) dupGroupsMap.get(key).docs.push(doc);
      }
    }
    const dupGroups = Array.from(dupGroupsMap.values());

    const [students, classes, subjects, teachers, calendarEvents] = await Promise.all([
      db.collection("students").find({}, { projection: { name: 1, surname: 1, ID: 1, user_ID: 1, class_id: 1 } }).toArray(),
      db.collection("class").find({}, { projection: { ID: 1, classname: 1, calendar: 1 } }).toArray(),
      db.collection("subjects").find({}, { projection: { name: 1, subject_name: 1, ID: 1 } }).toArray(),
      db.collection("teachers").find({}, { projection: { name: 1, surname: 1 } }).toArray(),
      db.collection("calendar_events").find({}).toArray(),
    ]);

    const studentMap = new Map(students.map(s => [String(s._id), s]));
    const classMap = new Map(classes.map(c => [String(c._id), c]));
    const subjectMap = new Map(subjects.map(s => [String(s._id), s.name || s.subject_name || s.ID || String(s._id)]));
    const teacherMap = new Map(teachers.map(t => [String(t._id), `${t.name || ""} ${t.surname || ""}`.trim()]));
    const eventByDate = new Map(calendarEvents.filter(e => e.date).map(e => [e.date, e]));

    const getMaxLessons = (classIdStr, subjectIdStr, dateStr) => {
      const cls = classMap.get(classIdStr);
      if (!cls || !Array.isArray(cls.calendar) || !dateStr) return 1;
      const evt = eventByDate.get(dateStr);
      let dayIdx = -1;
      if (evt && evt.type === "makeup" && typeof evt.replacementDayOfWeek === "number") {
        dayIdx = evt.replacementDayOfWeek;
      } else {
        const parts = String(dateStr).split("-").map(Number);
        if (parts.length === 3 && !parts.some(isNaN)) {
          const jsDay = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
          if (jsDay >= 1 && jsDay <= 5) dayIdx = jsDay - 1;
        }
      }
      if (dayIdx < 0 || !Array.isArray(cls.calendar[dayIdx])) return 1;
      const count = cls.calendar[dayIdx].filter(
        (slot) => slot && String(slot.subject_id) === subjectIdStr
      ).length;
      return Math.max(1, count);
    };

    const pointTypeLabel = (pt) => {
      if (pt === 1) return "საშინაო";
      if (pt === 2) return "აღრიცხვა / საკლასო";
      if (pt === 3) return "შემაჯამებელი";
      if (pt === 4) return "ექსტერნი";
      return String(pt ?? "");
    };

    const formatPoint = (g) => {
      if (g.point === -3) return g.checked === false ? "არ ჩთ" : "ჩთ";
      if (g.point === -2 || g.checked === false) return "არა (გაცდენა)";
      if (g.point === -1) return g.comment ? `განმავითარებელი (${g.comment})` : "დაესწრო (ქულის გარეშე)";
      return String(g.point);
    };

    const rows = [];
    let totalGroupsWithDuplicates = 0;
    let totalDuplicateDocs = 0;
    let sameSecondCount = 0;
    let diffTimeCount = 0;
    let diffPointTypeCount = 0;
    let diffLessonNumCount = 0;

    for (const grp of dupGroups) {
      const docs = grp.docs;
      const first = docs[0];
      const classIdStr = String(first.class_id || "");
      const subjectIdStr = grp._id.subject_id;
      const studentIdStr = grp._id.student_id;
      const dateStr = grp._id.date;
      const maxLessons = getMaxLessons(classIdStr, subjectIdStr, dateStr);

      const byLesson = new Map();
      for (const d of docs) {
        const ln = d.lesson_num || 1;
        if (!byLesson.has(ln)) byLesson.set(ln, []);
        byLesson.get(ln).push(d);
      }

      const hasSameLessonDup = Array.from(byLesson.values()).some(arr => arr.length > 1);
      const exceedsSchedule = docs.length > maxLessons;

      if (!hasSameLessonDup && !exceedsSchedule) {
        // Legitimate multiple lessons on same day (e.g. 2 lessons in calendar, lesson_num 1 and 2)
        continue;
      }

      totalGroupsWithDuplicates++;
      totalDuplicateDocs += docs.length;

      const student = studentMap.get(studentIdStr);
      const cls = classMap.get(classIdStr);
      const subjName = subjectMap.get(subjectIdStr) || subjectIdStr;

      const distinctTypes = new Set(docs.map(d => d.pointType));
      const distinctClasses = new Set(docs.map(d => String(d.class_id)));
      const distinctLessons = new Set(docs.map(d => d.lesson_num || 1));
      const distinctTimes = new Set(docs.map(d => d.time || ""));

      if (distinctTimes.size === 1) sameSecondCount++;
      else diffTimeCount++;
      if (distinctTypes.size > 1) diffPointTypeCount++;
      if (distinctLessons.size > 1) diffLessonNumCount++;

      const reason = hasSameLessonDup && exceedsSchedule
        ? `ერთსა და იმავე გაკვეთილზე გაორება + ცხრილზე მეტი (ცხრილით: ${maxLessons})`
        : hasSameLessonDup
          ? `ერთსა და იმავე გაკვეთილზე გაორება (lesson_num ემთხვევა)`
          : `ცხრილში დაგეგმილზე მეტი ჩანაწერი (ცხრილით: ${maxLessons}, ბაზაში: ${docs.length})`;

      for (const d of docs) {
        const tName = teacherMap.get(String(d.teacher_id)) || String(d.teacher_id || "");
        const dCls = classMap.get(String(d.class_id));
        rows.push({
          "კოლექცია": targetCol,
          "თარიღი": d.date || "",
          "კლასი": dCls?.ID || dCls?.classname || cls?.ID || cls?.classname || String(d.class_id || ""),
          "საგანი": subjName,
          "მასწავლებელი": tName,
          "მოსწავლე": student ? `${student.surname || ""} ${student.name || ""}`.trim() : studentIdStr,
          "პირადი №": student?.ID || student?.user_ID || "",
          "გაკვეთილის № (lesson_num)": d.lesson_num ?? "(არ აქვს)",
          "ცხრილით საათები": maxLessons,
          "ნიშნის ტიპი": pointTypeLabel(d.pointType),
          "შეფასება / დასწრება": formatPoint(d),
          "კომენტარი": d.comment || "",
          "შენახვის დრო (time)": d.time || "",
          "ჯგუფში ჩანაწერები": docs.length,
          "მიზეზი / დიაგნოზი": reason,
          "სხვადასხვა ტიპი?": distinctTypes.size > 1 ? "დიახ" : "არა",
          "სხვადასხვა კლასი?": distinctClasses.size > 1 ? "დიახ" : "არა",
          "სხვადასხვა lesson_num?": distinctLessons.size > 1 ? "დიახ" : "არა",
          "Grade _id": String(d._id),
        });
      }
    }

    console.log(`\n=== SUMMARY ===`);
    console.log(`Real duplicate groups: ${totalGroupsWithDuplicates} (${totalDuplicateDocs} total docs)`);
    console.log(`Same timestamp (exact same second / double-click race): ${sameSecondCount} groups`);
    console.log(`Different timestamps: ${diffTimeCount} groups`);
    console.log(`Different pointTypes within duplicate group: ${diffPointTypeCount} groups`);
    console.log(`Different lesson_num within duplicate group: ${diffLessonNumCount} groups`);

    rows.sort((a, b) => {
      return (b["თარიღი"] || "").localeCompare(a["თარიღი"] || "") ||
        (a["კლასი"] || "").localeCompare(b["კლასი"] || "", "ka") ||
        (a["საგანი"] || "").localeCompare(b["საგანი"] || "", "ka") ||
        (a["მოსწავლე"] || "").localeCompare(b["მოსწავლე"] || "", "ka");
    });

    const byReason = {};
    const byDate = {};
    const byClassSubject = {};
    for (const r of rows) {
      byReason[r["მიზეზი / დიაგნოზი"]] = (byReason[r["მიზეზი / დიაგნოზი"]] || 0) + 1;
      byDate[r["თარიღი"]] = (byDate[r["თარიღი"]] || 0) + 1;
      const csKey = `${r["კლასი"]} - ${r["საგანი"]} (${r["მასწავლებელი"]})`;
      byClassSubject[csKey] = (byClassSubject[csKey] || 0) + 1;
    }
    console.log("\nBreakdown by reason:", byReason);
    console.log("\nTop 10 dates:", Object.entries(byDate).sort((a, b) => b[1] - a[1]).slice(0, 10));
    console.log("\nTop 15 class-subject:", Object.entries(byClassSubject).sort((a, b) => b[1] - a[1]).slice(0, 15));

    // Print 5 sample groups to see exact timestamps and fields
    if (rows.length > 0) {
      console.log("\nFirst 10 rows sample:");
      console.log(JSON.stringify(rows.slice(0, 10), null, 2));
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ "სტატუსი": "დუბლირებული ნიშნები ვერ მოიძებნა" }]);
    ws["!cols"] = [
      { wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 28 }, { wch: 24 },
      { wch: 24 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 18 },
      { wch: 22 }, { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 44 },
      { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 26 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, "დუბლირებული ნიშნები");

    const summaryRows = Object.entries(byClassSubject)
      .sort((a, b) => b[1] - a[1])
      .map(([cs, count]) => ({ "კლასი - საგანი (მასწავლებელი)": cs, "დუბლირებული ჩანაწერები": count }));
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows.length > 0 ? summaryRows : [{ "სტატუსი": "ცარიელია" }]);
    wsSummary["!cols"] = [{ wch: 50 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, "შეჯამება");

    const outPath = path.join(__dirname, "../დუბლირებული_ნიშნები_2026.xlsx");
    XLSX.writeFile(wb, outPath);
    console.log("\nSaved Excel report to:", outPath);

  } catch (err) {
    console.error("Error:", err);
  } finally {
    await client.close();
  }
}

main();
