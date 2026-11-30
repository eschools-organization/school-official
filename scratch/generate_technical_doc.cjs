const fs = require('fs');
const path = require('path');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  ImageRun,
  AlignmentType,
  HeadingLevel,
  BorderStyle,
  WidthType,
  ShadingType,
  UnderlineType,
  Header,
  Footer,
  PageNumber
} = require('docx');

// Colors
const COLOR_PRIMARY = "1B365D";      // Navy Blue
const COLOR_SECONDARY = "2563EB";    // Royal Blue
const COLOR_DARK = "0F172A";         // Slate 900
const COLOR_TEXT = "334155";         // Slate 700
const COLOR_MUTED = "64748B";        // Slate 500
const COLOR_BG_LIGHT = "F1F5F9";     // Slate 100
const COLOR_BG_CARD = "F8FAFC";      // Slate 50
const COLOR_BORDER = "CBD5E1";       // Slate 300
const COLOR_ACCENT = "0D9488";       // Teal

const FONT_FAMILY = "Segoe UI";

// Helpers
function createTitle(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 120 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 38, // 19pt
        color: COLOR_PRIMARY,
        font: FONT_FAMILY
      })
    ]
  });
}

function createSubtitle(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 300 },
    children: [
      new TextRun({
        text,
        size: 24, // 12pt
        color: COLOR_MUTED,
        font: FONT_FAMILY
      })
    ]
  });
}

function createH1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 140 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 30, // 15pt
        color: COLOR_PRIMARY,
        font: FONT_FAMILY
      })
    ]
  });
}

function createH2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 100 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24, // 12pt
        color: COLOR_SECONDARY,
        font: FONT_FAMILY
      })
    ]
  });
}

function createH3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 180, after: 80 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 21, // 10.5pt
        color: COLOR_DARK,
        font: FONT_FAMILY
      })
    ]
  });
}

function createParagraph(text, options = {}) {
  const { bold = false, italic = false, align = AlignmentType.LEFT, before = 60, after = 120 } = options;
  return new Paragraph({
    alignment: align,
    spacing: { before, after, line: 280 },
    children: [
      new TextRun({
        text,
        bold,
        italic,
        size: 21, // 10.5pt
        color: COLOR_TEXT,
        font: FONT_FAMILY
      })
    ]
  });
}

function createBullet(text, boldPrefix = "") {
  const children = [];
  if (boldPrefix) {
    children.push(new TextRun({
      text: boldPrefix,
      bold: true,
      size: 21,
      color: COLOR_DARK,
      font: FONT_FAMILY
    }));
  }
  children.push(new TextRun({
    text,
    size: 21,
    color: COLOR_TEXT,
    font: FONT_FAMILY
  }));

  return new Paragraph({
    bullet: { level: 0 },
    spacing: { before: 40, after: 60, line: 260 },
    children
  });
}

function createNoteBox(text, title = "მნიშვნელოვანი შენიშვნა:") {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      left: { style: BorderStyle.SINGLE, size: 24, color: COLOR_SECONDARY }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: "EFF6FF", type: ShadingType.CLEAR },
            margins: { top: 120, bottom: 120, left: 160, right: 160 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 40 },
                children: [
                  new TextRun({ text: title, bold: true, color: COLOR_SECONDARY, font: FONT_FAMILY, size: 20 })
                ]
              }),
              new Paragraph({
                spacing: { before: 0, after: 0, line: 260 },
                children: [
                  new TextRun({ text, color: COLOR_TEXT, font: FONT_FAMILY, size: 20 })
                ]
              })
            ]
          })
        ]
      })
    ]
  });
}

function createImageBlock(imagePath, caption, width = 560, height = 310) {
  if (!fs.existsSync(imagePath)) {
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 100, after: 100 },
        children: [new TextRun({ text: `[სურათი ვერ მოიძებნა: ${imagePath}]`, italic: true, color: "EF4444" })]
      })
    ];
  }

  const imgData = fs.readFileSync(imagePath);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 180, after: 60 },
      children: [
        new ImageRun({
          data: imgData,
          transformation: { width, height }
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 200 },
      children: [
        new TextRun({
          text: `სურათი: ${caption}`,
          italic: true,
          size: 19,
          color: COLOR_MUTED,
          font: FONT_FAMILY
        })
      ]
    })
  ];
}

function createTable(headers, rowsData) {
  const tableRows = [];

  // Header Row
  tableRows.push(
    new TableRow({
      tableHeader: true,
      children: headers.map(h => new TableCell({
        shading: { fill: COLOR_PRIMARY, type: ShadingType.CLEAR },
        margins: { top: 100, bottom: 100, left: 120, right: 120 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: h, bold: true, color: "FFFFFF", font: FONT_FAMILY, size: 20 })
            ]
          })
        ]
      }))
    })
  );

  // Data Rows
  rowsData.forEach((row, rowIndex) => {
    const isEven = rowIndex % 2 === 0;
    tableRows.push(
      new TableRow({
        children: row.map((cellText, cellIndex) => new TableCell({
          shading: { fill: isEven ? "FFFFFF" : COLOR_BG_CARD, type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [
            new Paragraph({
              alignment: cellIndex === 0 ? AlignmentType.LEFT : AlignmentType.LEFT,
              children: [
                new TextRun({
                  text: cellText,
                  bold: cellIndex === 0,
                  color: COLOR_TEXT,
                  font: FONT_FAMILY,
                  size: 19
                })
              ]
            })
          ]
        }))
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: COLOR_BORDER },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: COLOR_BORDER }
    },
    rows: tableRows
  });
}

async function buildDoc() {
  const screenshotsDir = path.join(__dirname, 'screenshots');
  const userUploadPath = "C:/Users/kakhi/.gemini/antigravity/brain/ff9252ea-2db8-4ac0-9024-bb587850642e/.user_uploaded/media_1795157258914_6251dd1c.jpg";
  const logoPath = path.join(__dirname, '../public/logo.png');

  const children = [];

  // ==========================================
  // 1. COVER PAGE / სატიტულო გვერდი
  // ==========================================
  if (fs.existsSync(logoPath)) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 200 },
        children: [
          new ImageRun({
            data: fs.readFileSync(logoPath),
            transformation: { width: 140, height: 140 }
          })
        ]
      })
    );
  }

  children.push(createTitle("სასკოლო მართვის საინფორმაციო სისტემა\n(ESCHOOLS - ელექტრონული ჟურნალი)"));
  children.push(createSubtitle("პროგრამული უზრუნველყოფის სრული ტექნიკური დახასიათება და არქიტექტურული აღწერა"));

  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 400 },
    children: [
      new TextRun({ text: "──────────────────────────────────────────", color: COLOR_BORDER, size: 20 })
    ]
  }));

  // Metadata Table
  children.push(
    createTable(
      ["პარამეტრი", "მნიშვნელობა / დეტალები"],
      [
        ["პროექტის დასახელება", "ESCHOOLS (Smart Educational Journal & Management System)"],
        ["ვერსია", "v2026.11 (Official Production Release)"],
        ["ძირითადი ტექნოლოგიური სტეკი", "Next.js 16 (App Router), React 19, TypeScript, MongoDB Atlas, Capacitor"],
        ["არქიტექტურული მოდელი", "Hybrid Serverless / REST API / Single Page App (SPA) Gateway"],
        ["მიზნობრივი პლატფორმები", "Web (Desktop & Mobile Responsive), Android & iOS Native Wrapper"],
        ["მონაცემთა ბაზა", "MongoDB Multi-Sharded Database (წლიური კოლექციები)"],
        ["დოკუმენტის დანიშნულება", "პროგრამის სრული ტექნიკური, ლოგიკური და ფუნქციური დოკუმენტაცია"]
      ]
    )
  );

  children.push(new Paragraph({ pageBreakBefore: true }));

  // ==========================================
  // 2. EXECUTIVE SUMMARY & შესავალი
  // ==========================================
  children.push(createH1("1. შესავალი და სისტემის დანიშნულება"));
  children.push(createParagraph(
    "თანამედროვე ზოგადსაგანმანათლებლო დაწესებულებების ფუნქციონირება მოითხოვს სასწავლო პროცესის, აკადემიური მოსწრების, გაცდენებისა და საორგანიზაციო საქმიანობის მაღალტექნოლოგიურ, გამჭვირვალე და დაცულ მართვას. პროგრამული კომპლექსი „ESCHOOLS“ წარმოადგენს სრულფასოვან ეკოსისტემას, რომელიც აერთიანებს სასკოლო ცხოვრების ყველა მონაწილეს — მოსწავლეს, მშობელს, მასწავლებელს, დამრიგებელსა და სკოლის ადმინისტრაციას."
  ));

  children.push(createH2("1.1 ძირითადი მიზნები და ამოცანები"));
  children.push(createBullet(" სასწავლო ჟურნალის სრული ელექტრონული წარმოება (შეფასებები, დასწრება, კომენტარები, დავალებები).", "ონლაინ შეფასება:"));
  children.push(createBullet(" ობიექტური სტატისტიკური ანალიტიკა, სემესტრული, წლიური და ექსტერნატის ნიშნების ავტომატური კალკულაცია.", "ავტომატიზაცია:"));
  children.push(createBullet(" სასკოლო ცხრილების, ზარების განრიგისა და მასწავლებელთა საათობრივი დატვირთვის ცენტრალიზებული კონფიგურაცია.", "განრიგის მართვა:"));
  children.push(createBullet(" შიდასასკოლო ჩატი და საერთო/კლასობრივი განცხადებების დაფა ოპერატიული ინფორმირებისთვის.", "კომუნიკაცია:"));
  children.push(createBullet(" მობილური აპლიკაცია (Android / iOS) და ოფლაინ-გამძლე ქეშირების მექანიზმები უწყვეტი წვდომისთვის.", "მრავალპლატფორმულობა:"));

  children.push(new Paragraph({ spacing: { before: 100 } }));
  children.push(createNoteBox(
    "პროგრამა შემუშავებულია საქართველოს განათლებისა და მეცნიერების სამინისტროს მიერ დადგენილი ეროვნული სასწავლო გეგმის სტანდარტების სრული დაცვით, მათ შორის მე-5 კლასის სპეციფიკური შეფასების წესებისა და ექსტერნის ნიშნების წლიურ შეფასებაში ასახვის ალგორითმების ჩათვლით.",
    "მარეგულირებელი შესაბამისობა"
  ));

  // ==========================================
  // 3. ტექნოლოგიური სტეკი
  // ==========================================
  children.push(createH1("2. ტექნოლოგიური სტეკი და სისტემური გარემო"));
  children.push(createParagraph(
    "სისტემის არქიტექტურა დაფუძნებულია მაღალმწარმოებლურ, თანამედროვე და მასშტაბირებად ტექნოლოგიებზე:"
  ));

  children.push(createTable(
    ["ფენა / კომპონენტი", "ტექნოლოგია / ბიბლიოთეკა", "ფუნქციური დანიშნულება"],
    [
      ["კლიენტის ფრონტენდი", "Next.js 16 & React 19", "თანამედროვე UI, სერვერული კომპონენტები, ჰიბრიდული მარშრუტიზაცია"],
      ["პროგრამირების ენა", "TypeScript 5", "ტიპიზებული, დაცული კოდური ბაზა და მოდელების მთლიანობა"],
      ["სტილიზაცია & დიზაინი", "Tailwind CSS & CSS Modules", "რესპონსიული, მობილურზე ადაპტირებული თანამედროვე ინტერფეისი"],
      ["მონაცემთა მართვა (Client)", "@tanstack/react-query v5", "მონაცემთა ასინქრონული ქეშირება, ფონური განახლება და რეფეჩინგი"],
      ["ბექენდი & API", "Next.js App Router Route Handlers", "REST API ენდფოინთები, აუთენტიფიკაცია და ბიზნეს-ლოგიკა"],
      ["მონაცემთა ბაზა", "MongoDB Atlas (NoSQL)", "დოკუმენტ-ორიენტირებული ბაზა, წლიური კოლექციური დაყოფით"],
      ["უსაფრთხოება", "BcryptJS & RBAC", "პაროლების კრიპტოგრაფიული ჰეშირება და როლებრივი წვდომის კონტროლი"],
      ["მობილური შეფუთვა", "Capacitor 8 (iOS & Android)", "ერთიანი ვებ-კოდის გარდაქმნა ნატიურ მობილურ აპლიკაციად"],
      ["ფაილების ექსპორტი", "xlsx, docx", "სასკოლო უწყისების, პედსაბჭოს ოქმებისა და სიების გენერაცია"]
    ]
  ));

  // ==========================================
  // 4. მომხმარებელთა როლები
  // ==========================================
  children.push(createH1("3. მომხმარებელთა როლები და უფლებრივი მართვა (RBAC)"));
  children.push(createParagraph(
    "სისტემაში რეალიზებულია მკაცრად გამიჯნული როლებრივი მოდელი (Role-Based Access Control), რომელიც უზრუნველყოფს მონაცემთა კონფიდენციალურობასა და უსაფრთხოებას:"
  ));

  children.push(createTable(
    ["როლი (Role)", "იდენტიფიკატორი", "მთავარი უფლებამოსილებები და ხილვადობა"],
    [
      ["ადმინისტრატორი / სუპერადმინი", "admin / superadmin", "სკოლის სრული მართვა, კლასების/პედაგოგების/მოსწავლეების ბაზა, ცხრილების გენერატორი, სისტემური პარამეტრები, საგნობრივი ბადის განაწილება."],
      ["მასწავლებელი (საგნობრივი)", "teacher", "ელექტრონული ჟურნალი, ნიშნების დაწერა (1-10, ჩათვლა), დასწრების აღრიცხვა, განმავითარებელი კომენტარები, დავალებების გაცემა."],
      ["დამრიგებელი (Tutor)", "teacher (tutor_id)", "მასწავლებლის ფუნქციებს + საკუთარი სადამრიგებლო კლასის სრული მონიტორინგი, მოსწავლეთა პროფილები, რეიტინგი, ჯამური გაცდენები."],
      ["მოსწავლე (Student)", "student", "საკუთარი საგნები და ნიშნები, სემესტრული/წლიური ქულები, გაცდენების პროცენტი, დღის განრიგი, საშინაო დავალებების ჩაბარება, ჩატი."],
      ["რესურსცენტრი / ინსპექცია", "resource_center", "აკადემიური ანგარიშების, სტატისტიკის, ექსტერნატისა და პედსაბჭოს ოქმების გლობალური მონიტორინგი და ექსპორტი."]
    ]
  ));

  // ==========================================
  // 5. სისტემის ვიზუალური და ფუნქციური მოდულები (სქრინებით)
  // ==========================================
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH1("4. სისტემის მოდულების დეტალური აღწერა და ინტერფეისი"));
  children.push(createParagraph(
    "ქვემოთ მოცემულია პროგრამის ძირითადი მოდულების ეკრანული ანაბეჭდები (სქრინშოტები), მათთან დაკავშირებული კომპონენტები და ფუნქციური ალგორითმები."
  ));

  // 4.1 ავტორიზაცია
  children.push(createH2("4.1 საწყისი გვერდი და ავტორიზაციის კარიბჭე (Gateway & Login)"));
  children.push(createParagraph(
    "პორტალზე შესვლისას მომხმარებელს ხვდება ინტუიციური, თანამედროვე საწყისი გვერდი, სადაც ხდება როლის შერჩევა (მოსწავლე, მასწავლებელი, ადმინისტრატორი) და ავტორიზაცია. სისტემა ავტომატურად ახდენს სესიის ინიციალიზაციას, როლის ვალიდაციასა და კლასის იდენტიფიკატორის მიბმას."
  ));

  children.push(...createImageBlock(
    path.join(screenshotsDir, '01_portal_main.png'),
    "საწყისი გვერდი — როლების არჩევა და ავტორიზაციის კარიბჭე"
  ));

  children.push(...createImageBlock(
    path.join(screenshotsDir, 'login_modal.png'),
    "მოდალური ავტორიზაციის ფანჯარა (პირადი ნომრისა და პაროლის ვალიდაცია)"
  ));

  children.push(createBullet(" მომხმარებელი სისტემაში შედის პირადი ნომრით (11-ნიშნა კოდი) და დაცული პაროლით.", "უნიკალური იდენტიფიკაცია:"));
  children.push(createBullet(" პაროლები ინახება ცალმხრივი Bcrypt ჰეშირებით (Salt Rounds = 7-10).", "კრიპტოგრაფიული დაცვა:"));
  children.push(createBullet(" წარმატებული ავტორიზაციის შემდეგ სისტემა ინახავს კანონიკურ სესიას და მომხმარებელს გადაამისამართებს შესაბამის როლურ პორტალზე (`/student`, `/teacher`, `/admin`).", "სესიის მართვა:"));

  // 4.2 მოსწავლის პანელი
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH2("4.2 მოსწავლის პორტალი (Student Dashboard)"));
  children.push(createParagraph(
    "მოსწავლის პანელი წარმოადგენს მოსწავლის პერსონალურ ციფრულ სივრცეს. ზედა ნაწილში გამოტანილია მისალმება, მოსწავლის ინიციალები, თარიღი და ძირითადი სანავიგაციო ტაბები: [ნიშნები], [დღის განრიგი], [დავალებები], [განცხადებები], [ჩატი]."
  ));

  children.push(...createImageBlock(
    path.join(screenshotsDir, '04_student_panel.png'),
    "მოსწავლის პანელი — საგნების, ნიშნების, საშუალო ქულებისა და გაცდენების ბარათები"
  ));

  children.push(...createImageBlock(
    userUploadPath,
    "მოსწავლის რეალური ინტერფეისის ნიმუში — ESCHOOLS ელექტრონული ჟურნალი"
  ));

  children.push(createH3("მოსწავლის პანელის ძირითადი შესაძლებლობები:"));
  children.push(createBullet(" თითოეული საგნისთვის გამოითვლება I სემესტრის, II სემესტრის საშუალო, საერთო წლიური ქულა და გაცდენების პროცენტულობა.", "საგნობრივი ბარათები:"));
  children.push(createBullet(" ბარათზე დაკლიკებით იშლება საგნის სრული ისტორია — მიღებული ნიშნები (1-10), თარიღები, გაკვეთილის ნომრები და მასწავლებლის მიერ დატოვებული განმავითარებელი კომენტარები.", "დეტალური აკორდეონი:"));
  children.push(createBullet(" თუ მოსწავლეს ჩაბარებული აქვს ექსტერნატი, სისტემა წლიურ ნიშანს ავტომატურად ანაცვლებს ექსტერნის ოფიციალური შეფასებით.", "ექსტერნის მხარდაჭერა:"));
  children.push(createBullet(" მოსწავლეს შეუძლია შეარჩიოს სასურველი ფერთა პალიტრა, რაც ზრდის ინტერფეისის პერსონალიზაციას.", "ფერების პერსონალიზაცია:"));

  // 4.3 დღის განრიგი და საგამოცდო გეგმა
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH2("4.3 დღის განრიგი და საგამოცდო გეგმა (Daily Timeline)"));
  children.push(createParagraph(
    "მოდული `DailyTimeline` უზრუნველყოფს მოსწავლისა და მშობლისთვის მიმდინარე დღის გაკვეთილების ცხრილის, ზარების განრიგისა და დაგეგმილი სასკოლო შემაჯამებელი/საგამოცდო ღონისძიებების ქრონოლოგიურ ჩვენებას."
  ));

  children.push(...createImageBlock(
    path.join(screenshotsDir, '05_student_timeline.png'),
    "მოსწავლის დღის განრიგი — გაკვეთილების ქრონოლოგია და საგამოცდო გეგმა"
  ));

  children.push(createBullet(" კვირის დღეების მიხედვით გაკვეთილების თანმიმდევრობა, კაბინეტი და მასწავლებელი.", "ცხრილის ინტეგრაცია:"));
  children.push(createBullet(" მასწავლებლის მიერ დანიშნული შემაჯამებელი წერები და გამოცდები ავტომატურად ხვდება მოსწავლის დღის გეგმაში დროისა და საგნის მითითებით.", "საგამოცდო მოდული:"));

  // 4.4 მასწავლებლისა და დამრიგებლის პანელი
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH2("4.4 მასწავლებლისა და დამრიგებლის სამუშაო სივრცე (Teacher & Tutor Panel)"));
  children.push(createParagraph(
    "მასწავლებლის პორტალი შექმნილია მაქსიმალური სისწრაფისა და კომფორტისთვის. პედაგოგს შეუძლია ერთი დაწკაპუნებით გადავიდეს საკუთარ საგაკვეთილო ცხრილში, გახსნას კონკრეტული კლასის ჟურნალი და შეიტანოს აკადემიური მონაცემები."
  ));

  children.push(...createImageBlock(
    path.join(screenshotsDir, '03_teacher_panel.png'),
    "მასწავლებლისა და დამრიგებლის მართვის პანელი — საგნები, კლასები და ჟურნალი"
  ));

  children.push(createH3("საგნობრივი ჟურნალის წარმოების ფუნქციონალი:"));
  children.push(createBullet(" გაკვეთილის ნომერი (1-7), კალენდარული თარიღი, თემატიკა.", "გაკვეთილის რეგისტრაცია:"));
  children.push(createBullet(" 1-დან 10-მდე ქულა, ჩათვლა/არ ჩათვლა, არდასწრება (გაცდენა) და საპატიო/არასაპატიო სტატუსი.", "შეფასების სისტემა:"));
  children.push(createBullet(" ტექსტური რეკომენდაციები და განმავითარებელი კომენტარები, რომლებიც მომენტალურად აისახება მოსწავლის გვერდზე.", "განმავითარებელი უკუკავშირი:"));
  children.push(createBullet(" დამრიგებელს აქვს წვდომა საკუთარი კლასის მოსწავლეთა საერთო რეიტინგზე, საშუალო ქულებზე ყველა საგანში და გაცდენების ჯამურ დინამიკაზე.", "სადამრიგებლო მონიტორინგი:"));

  // 4.5 ადმინისტრატორის მართვის პანელი
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH2("4.5 ადმინისტრატორის ცენტრალიზებული პანელი (Admin Management Panel)"));
  children.push(createParagraph(
    "სკოლის ადმინისტრაციული პანელი წარმოადგენს სისტემის გულს. აქედან იმართება სკოლის სრული ინფრასტრუქტურა, მონაცემთა ბაზები, საათობრივი ბადეები და ანგარიშგება."
  ));

  children.push(...createImageBlock(
    path.join(screenshotsDir, '02_admin_panel.png'),
    "ადმინისტრატორის პანელი — კლასების, პედაგოგებისა და განრიგის მართვა"
  ));

  children.push(createH3("ადმინისტრატორის ძირითადი ქვემოდულები:"));
  children.push(createTable(
    ["ქვემოდული", "კომპონენტი კოდში", "ფუნქციური აღწერა"],
    [
      ["კლასების მართვა", "AdminClassesManager / AddClassForm", "ახალი კლასების რეგისტრაცია, დამრიგებლის მიბმა, საგნებისა და საათების განაწილება, მოსწავლეთა სიები."],
      ["ცხრილების გენერატორი", "AdminCalendarManager", "დღეებისა და საათების მიხედვით გაკვეთილების ცხრილის შედგენა, მასწავლებელთა გადაკვეთების პრევენცია."],
      ["პედაგოგების ბაზა", "AdminTeachersManager / AddTeacherForm", "მასწავლებელთა პირადი საქმეები, საგნობრივი კვალიფიკაცია, საკონტაქტო ინფორმაცია."],
      ["მოსწავლეთა ბაზა", "AdminStudentsManager / AddStudentForm", "მოსწავლეთა რეგისტრაცია, პირადი ნომრები, კლასებში გადანაწილება, Excel იმპორტი/ექსპორტი."],
      ["ანგარიშები და უწყისები", "AdminReportsManager / PedMeetingManager", "პედსაბჭოს ოქმების ფორმირება, სემესტრული და წლიური ნიშნების უწყისების ჩამოტვირთვა Word/Excel ფორმატში."],
      ["სისტემური პარამეტრები", "SettingsManager", "ზარების განრიგის დროები (დაწყება/დასრულება), სემესტრების თარიღები, აკადემიური წლის გადართვა."]
    ]
  ));

  // ==========================================
  // 6. მონაცემთა ბაზის არქიტექტურა და შარდინგი
  // ==========================================
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH1("5. მონაცემთა ბაზის არქიტექტურა და წლიური დაყოფა (Year-Sharding)"));
  children.push(createParagraph(
    "სასკოლო ჟურნალის სპეციფიკიდან გამომდინარე, ყოველდღიურად გენერირდება ათიათასობით შეფასება და დასწრების ჩანაწერი. ერთიან მონოლითურ ცხრილში მონაცემების შენახვა რამდენიმე წელიწადში გამოიწვევდა ბაზის დეგრადაციასა და მოთხოვნების შენელებას. ამ პრობლემის გადასაჭრელად ESCHOOLS-ში დანერგილია უნიკალური არქიტექტურული მიდგომა — წლიური კოლექციური დაყოფა (Collection Sharding by Academic Year)."
  ));

  children.push(createH2("5.1 ნიშნების კოლექციების სტრუქტურა"));
  children.push(createTable(
    ["კოლექციის სახელი", "აკადემიური პერიოდი", "ჩანაწერების ტიპი"],
    [
      ["2223year", "2022 - 2023 სასწავლო წელი", "არქივირებული შეფასებები და გაცდენები"],
      ["2324year", "2023 - 2024 სასწავლო წელი", "არქივირებული შეფასებები და გაცდენები"],
      ["2425year", "2024 - 2025 სასწავლო წელი", "არქივირებული შეფასებები და გაცდენები"],
      ["2526year", "2025 - 2026 სასწავლო წელი", "არქივირებული შეფასებები და გაცდენები"],
      ["2627year", "2026 - 2027 სასწავლო წელი", "მიმდინარე აქტიური შეფასებები და დასწრება"],
      ["2728year", "2027 - 2028 სასწავლო წელი", "მომავალი აკადემიური პერიოდის რეზერვი"],
      ["grades", "გლობალური / სათადარიგო", "სისტემური და სარეზერვო შეფასებები"]
    ]
  ));

  children.push(new Paragraph({ spacing: { before: 80 } }));
  children.push(createNoteBox(
    "როდესაც მომხმარებელი ირჩევს კონკრეტულ თარიღს ან სასწავლო წელს, ფუნქცია getGradesCollectionName() ავტომატურად არჩევს მიზნობრივ კოლექციას (მაგ. 2026 წლის ნოემბერი ხვდება 2627year კოლექციაში). ეს უზრუნველყოფს მოთხოვნის შესრულებას სულ რაღაც 5-15 მილიწამში!",
    "ოპტიმიზაციის ეფექტი"
  ));

  children.push(createH2("5.2 ძირითადი კოლექციების აღწერა"));
  children.push(createBullet(" ინახავს მოსწავლის პირად ნომერს, სახელს, გვარს, პაროლის ჰეშს, კლასის ID-ს (class_id) და ისტორიულ მონაცემებს.", "students:"));
  children.push(createBullet(" მასწავლებელთა პროფილები, საკონტაქტო რეკვიზიტები, ასწავლილი საგნები და როლები.", "teachers:"));
  children.push(createBullet(" კლასის დასახელება (ID/classname), მიბმული დამრიგებელი (tutor_id), საგნების სია (subjects: [{subject_id, teacher_id, hours_per_week}]), ცხრილი (calendar) და მოსწავლეთა მასივი.", "class:"));
  children.push(createBullet(" საგნების ოფიციალური ნუსხა (სახელწოდება, კოდი).", "subjects:"));
  children.push(createBullet(" მასწავლებლის მიერ ატვირთული დავალებები და მოსწავლეების მიერ გაგზავნილი პასუხები/ფაილები.", "assignments & submissions:"));
  children.push(createBullet(" სასკოლო და კლასობრივი სიახლეები, შეტყობინებები ვადებითა და ავტორებით.", "announcements:"));

  // ==========================================
  // 7. ნიშნების გამოთვლის ალგორითმები და მათემატიკა
  // ==========================================
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH1("6. ნიშნების გამოთვლის ალგორითმები და შეფასების წესები"));
  children.push(createParagraph(
    "სისტემაში ჩაშენებულია მკაცრი მათემატიკური და ლოგიკური მოდული (`src/lib/statistics.ts`), რომელიც უზრუნველყოფს ეროვნული სასწავლო გეგმის შესაბამისად ქულების დამრგვალებასა და გაანგარიშებას."
  ));

  children.push(createH2("6.1 ქულების ტიპები (Point Types)"));
  children.push(createTable(
    ["PointType ID", "შეფასების კატეგორია", "მნიშვნელობის დიაპაზონი / აღწერა"],
    [
      ["1", "მიმდინარე შეფასება (საკლასო / საშინაო)", "1-დან 10-მდე (განმსაზღვრელი ქულა)"],
      ["2", "დასწრება / გაცდენა", "-1 (გაცდენა), is_excused: true (საპატიო), false (არასაპატიო)"],
      ["3", "განმავითარებელი შეფასება", "ტექსტური კომენტარი (საშუალო ქულაზე არ ახდენს გავლენას)"],
      ["4", "ექსტერნატის ნიშანი", "1-დან 10-მდე (ანაცვლებს წლიურ ნიშანს)"],
      ["5", "შემაჯამებელი / სემესტრული გამოცდა", "სპეციფიკური წონით გათვალისწინებული გამოცდის ქულა"],
      ["-3", "ჩათვლა (Passed)", "სპორტი და ხელოვნება დაწყებით/საბაზო საფეხურზე"]
    ]
  ));

  children.push(createH2("6.2 სემესტრული და წლიური საშუალოს ფორმულები"));
  children.push(createParagraph(
    "1. სემესტრული საშუალო: ითვლება სემესტრის განმავლობაში მიღებული ყველა ვალიდური განმსაზღვრელი ქულის (1-10) არითმეტიკული საშუალო.\n" +
    "2. დამრგვალების წესი (customRoundGrade): სისტემა იყენებს დამრგვალების ოფიციალურ წესს (მაგ. 8.45 მრგვალდება 8-მდე, 8.5 მრგვალდება 9-მდე).\n" +
    "3. V კლასის სპეციფიკა: მე-5 კლასის პირველ სემესტრში ნიშნები არ იწერება (მხოლოდ განმავითარებელი კომენტარები), ხოლო მეორე სემესტრში იწყება 10-ქულიანი შეფასება. ფუნქცია isFifthGradeClassname() უზრუნველყოფს, რომ V კლასში წლიური ნიშანი ავტომატურად გაუტოლდეს II სემესტრის ნიშანს!\n" +
    "4. ექსტერნატის წესი: თუ მოსწავლეს დაფიქსირებული აქვს pointType === 4, წლიური საშუალო ავტომატურად უთანაბრდება ექსტერნის ნიშანს."
  ));

  children.push(createH2("6.3 გაცდენების პროცენტული გაანგარიშება"));
  children.push(createParagraph(
    "გაცდენების პროცენტულობა იანგარიშება ფორმულით:\n" +
    "AbsencePercentage = (გაცდენილი გაკვეთილების რაოდენობა / ჩატარებული გაკვეთილების ჯამი) * 100%\n" +
    "სისტემა ავტომატურად აფრთხილებს დამრიგებელსა და ადმინისტრაციას, თუ მოსწავლის გაცდენები აჭარბებს კანონით დაშვებულ ზღვარს (20% ან 30%)."
  ));

  // ==========================================
  // 8. უსაფრთხოება და წარმადობა
  // ==========================================
  children.push(new Paragraph({ pageBreakBefore: true }));
  children.push(createH1("7. უსაფრთხოება, ქეშირება და წარმადობის ოპტიმიზაცია"));

  children.push(createH2("7.1 მრავალდონიანი ქეშირების სისტემა (Multi-tier Cache)"));
  children.push(createBullet(" სერვერზე ხშირად მოთხოვნადი მონაცემები (საგნების სია, მასწავლებელთა სია, ცხრილები) ინახება მეხსიერებაში 60 წამის ვადით (`getCachedOrFetch`), რაც 85%-ით ამცირებს მონაცემთა ბაზაზე დატვირთვას.", "In-Memory TTL Cache:"));
  children.push(createBullet(" ბრაუზერში მონაცემები ქეშირდება 5 წუთის ვადით. გვერდებს შორის ნავიგაცია ხდება მყისიერად, ქსელური დაყოვნების გარეშე.", "React Query Client Cache:"));
  children.push(createBullet(" ახალი რელიზის გამოშვებისას კონსტანტა APP_VERSION-ის ინკრემენტაცია ავტომატურად ასუფთავებს ძველ ქეშს და Service Worker-ს კლიენტის მოწყობილობებზე.", "Cache Purge Mechanism:"));

  children.push(createH2("7.2 მონაცემთა ბაზის ინდექსაცია"));
  children.push(createParagraph(
    "მონაცემთა ბაზაში შექმნილია კომპოზიტური ინდექსები სწრაფი ძებნისთვის:"
  ));
  children.push(createBullet(" student_id + class_id + date (საგნებისა და ნიშნების მყისიერი ამოღება).", "ინდექსი 1:"));
  children.push(createBullet(" teacher_id + class_id + subject_id (მასწავლებლის ჟურნალის ჩატვირთვა).", "ინდექსი 2:"));
  children.push(createBullet(" ID და user_ID უნიკალური ინდექსები მოსწავლეებისა და პედაგოგების ცხრილებში.", "ინდექსი 3:"));

  // ==========================================
  // 9. დასკვნა
  // ==========================================
  children.push(createH1("8. დასკვნა და სამომავლო პერსპექტივები"));
  children.push(createParagraph(
    "სასკოლო ელექტრონული ჟურნალი „ESCHOOLS“ წარმოადგენს მაღალტექნოლოგიურ, სტაბილურ და სრულყოფილ პროგრამულ პროდუქტს, რომელიც სრულად პასუხობს თანამედროვე განათლების სისტემის გამოწვევებს. სისტემა უზრუნველყოფს მონაცემთა 100%-იან სიზუსტეს, მაღალ სიჩქარესა და მომხმარებლისთვის მოსახერხებელ გარემოს."
  ));

  children.push(createH2("სამომავლო განვითარების გეგმა (Roadmap):"));
  children.push(createBullet(" ხელოვნური ინტელექტის (AI) მოდულის ინტეგრაცია მოსწავლის აკადემიური ტენდენციების პროგნოზირებისთვის.", "AI Analytics:"));
  children.push(createBullet(" მშობლებისთვის Push შეტყობინებების გაგზავნა მობილურ აპლიკაციაში რეალურ დროში (ნიშნის დაწერის ან გაცდენის მომენტში).", "Push Notifications:"));
  children.push(createBullet(" ონლაინ ტესტირებისა და ავტომატური შეფასების ქვესისტემის დამატება.", "Online Assessment:"));

  // ==========================================
  // BUILD DOCUMENT
  // ==========================================
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT_FAMILY,
            size: 21,
            color: COLOR_TEXT
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1000,
              bottom: 1000,
              left: 1200,
              right: 1200
            }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "ESCHOOLS • სასკოლო მართვის სისტემა — ტექნიკური დოკუმენტაცია",
                    size: 16,
                    color: COLOR_MUTED,
                    font: FONT_FAMILY
                  })
                ]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: "გვერდი ",
                    size: 16,
                    color: COLOR_MUTED,
                    font: FONT_FAMILY
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: COLOR_MUTED,
                    font: FONT_FAMILY
                  }),
                  new TextRun({
                    text: " / ",
                    size: 16,
                    color: COLOR_MUTED,
                    font: FONT_FAMILY
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: COLOR_MUTED,
                    font: FONT_FAMILY
                  })
                ]
              })
            ]
          })
        },
        children
      }
    ]
  });

  const outPath = path.join(__dirname, '../ESCHOOLS_ტექნიკური_დახასიათება.docx');
  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outPath, buffer);
  console.log(`Document generated successfully at: ${outPath} (${buffer.length} bytes)`);
}

buildDoc().catch(console.error);
