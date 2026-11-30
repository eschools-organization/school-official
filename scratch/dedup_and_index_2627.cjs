const { MongoClient, ObjectId } = require("mongodb");

const uri = process.env.MONGODB_URI || "mongodb+srv://kakhiweinrooneykakhidze_db_user:XnInXModwMkw2J3j@gimnazia.zbe8lqs.mongodb.net/school?appName=gimnazia";

function scoreDoc(g) {
  let score = 0;
  if (typeof g.point === "number" && g.point >= 0) score += 100;
  else if (g.point === -3) score += 90;
  if (g.comment && String(g.comment).trim() !== "") score += 50;
  if (g.point === -2 || g.checked === false) score += 20;
  if (g.pointType === 3 || g.pointType === 4) score += 5;
  return score;
}

async function main() {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db("school");
    const col = db.collection("2627year");

    // 1. Normalize missing/null lesson_num to 1 so the unique index is consistent
    const normRes = await col.updateMany(
      { $or: [{ lesson_num: { $exists: false } }, { lesson_num: null }] },
      { $set: { lesson_num: 1 } }
    );
    console.log(`Normalized missing/null lesson_num -> 1: ${normRes.modifiedCount} docs updated.`);

    // 2. Find exact same-lesson duplicates: (student_id, subject_id, date, lesson_num)
    const dupGroups = await col.aggregate([
      {
        $group: {
          _id: {
            student_id: "$student_id",
            subject_id: "$subject_id",
            date: "$date",
            lesson_num: "$lesson_num"
          },
          count: { $sum: 1 },
          ids: { $push: "$_id" }
        }
      },
      { $match: { count: { $gt: 1 } } }
    ]).toArray();

    console.log(`Found ${dupGroups.length} exact same-lesson duplicate groups.`);

    const idsToDelete = [];
    const studentPullMap = new Map(); // studentIdStr -> ObjectId[]

    if (dupGroups.length > 0) {
      const allIds = dupGroups.flatMap(g => g.ids);
      const docs = await col.find({ _id: { $in: allIds } }).toArray();
      const docMap = new Map(docs.map(d => [String(d._id), d]));

      for (const grp of dupGroups) {
        const grpDocs = grp.ids.map(id => docMap.get(String(id))).filter(Boolean);
        if (grpDocs.length <= 1) continue;

        // Sort descending by quality score, then latest time, then latest _id
        grpDocs.sort((a, b) => {
          const diff = scoreDoc(b) - scoreDoc(a);
          if (diff !== 0) return diff;
          const timeDiff = String(b.time || "").localeCompare(String(a.time || ""));
          if (timeDiff !== 0) return timeDiff;
          return String(b._id).localeCompare(String(a._id));
        });

        const keep = grpDocs[0];
        const extras = grpDocs.slice(1);
        for (const extra of extras) {
          idsToDelete.push(extra._id);
          const sIdStr = String(extra.student_id || "");
          if (ObjectId.isValid(sIdStr)) {
            if (!studentPullMap.has(sIdStr)) studentPullMap.set(sIdStr, []);
            studentPullMap.get(sIdStr).push(extra._id);
          }
        }
      }

      if (idsToDelete.length > 0) {
        const delRes = await col.deleteMany({ _id: { $in: idsToDelete } });
        console.log(`Deleted ${delRes.deletedCount} exact duplicate docs from 2627year.`);

        const studentOps = [];
        for (const [sIdStr, pullIds] of studentPullMap.entries()) {
          studentOps.push({
            updateOne: {
              filter: { _id: new ObjectId(sIdStr) },
              update: { $pull: { points: { $in: pullIds } } }
            }
          });
        }
        if (studentOps.length > 0) {
          const pullRes = await db.collection("students").bulkWrite(studentOps);
          console.log(`Cleaned stale point refs from ${pullRes.modifiedCount} students.`);
        }
      }
    }

    // 3. Create unique index on (student_id, subject_id, date, lesson_num)
    console.log("Creating unique index uniq_student_subject_date_lesson on 2627year...");
    const idxName = await col.createIndex(
      { student_id: 1, subject_id: 1, date: 1, lesson_num: 1 },
      { unique: true, name: "uniq_student_subject_date_lesson" }
    );
    console.log("Unique index created successfully:", idxName);
  } catch (err) {
    console.error("Error:", err);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main();
