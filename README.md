# Production Technology Job Request

โฟลเดอร์งานของโปรเจกต์ (อัปเดตจากแชตกับ Claude)

| ไฟล์ | คืออะไร |
| --- | --- |
| (ระบบ Design) | ถอดออกชั่วคราว (8 ธ.ค. 2026) — ทีม Design กำลังพัฒนาระบบของตัวเอง หน้าแรกยังแสดงการ์ด Design แบบ "กำลังพัฒนา" ข้อมูลเดิม `store/ds__*` ใน Firestore ยังเก็บไว้ ดูโค้ดเดิมได้ที่ commit ก่อน `pt-workspace` ถูกลบ |
| `machine-dashboard/` | ระบบแจ้งซ่อมทีม Machine (ซ่อมบำรุง) หน้าตาแบบเดียวกับ Pro. Technology Dept. Job Request: หน้าแจ้งซ่อมไม่ต้อง login (รันเลขที่ MR26-0001) · ช่างกดรับงานเอง รับคนเดียวได้แล้วเพิ่มสมาชิกทีมทีหลัง · เกินเวลาหัวหน้ามอบหมาย · ตรวจความเกี่ยวข้องกับ TPM ตอนปิดงาน (เทียบใบ WI-TPM) · ภาพรวม รายการงาน ทบทวน TPM · login รหัสพนักงาน + PIN · จัดการผู้ใช้ ตั้งค่า นำออก Excel / สำรอง .json · ข้อมูลเก็บในเบราว์เซอร์เครื่องนั้น |
| `docs/ออกแบบระบบแจ้งซ่อม-Power-Platform.docx` | เอกสารออกแบบระบบแจ้งซ่อมบน SharePoint + Power Apps + Power Automate (ฉบับ 1 พ.ย. 2026) |
| `docs/สถานะงาน-ระบบแจ้งซ่อม-PowerApps.md` | สถานะล่าสุด การตัดสินใจ และขั้นถัดไปของงานสร้างจริงบน Power Platform (สำเนาจากเอกสารใน Project) |


## โครงสร้างไฟล์

เปิด `index.html` เพื่อเลือกระบบ หรือเปิด `index.html` ในโฟลเดอร์ของแต่ละระบบได้เลย (ดับเบิลคลิกเปิดใน Edge/Chrome)

```
index.html                  หน้าเลือกระบบ
machine-dashboard/
  index.html                โครงหน้าเว็บ
  css/style.css             หน้าตา (สี ฟอนต์ เลย์เอาต์)
  js/data.js                ข้อมูลอ้างอิง: รายการเครื่องจักร (ASSETS) และใบตรวจ WI-TPM (TPM)
  js/app.js                 การทำงานทั้งหมดของระบบ
  assets/logo.png           โลโก้
shared/
  firebase-config.js        ค่าเชื่อมต่อโปรเจกต์ Firebase (เปิดเผยได้ สิทธิ์คุมด้วย rules)
  fb.js                     ล็อกอิน + อ่าน/เขียน Firestore (บันทึกเฉพาะช่องที่เปลี่ยน) + ย่อรูป
  camera.js                 กล้องถ่ายรูปหน้างาน + หน้าดูรูปขนาดเต็ม
  theme.css                 หน้าตาที่ใช้ร่วมกันทั้งสองระบบ (สี ตัวอักษร ระยะห่าง ปุ่ม จุดสถานะ)
  icons.js                  ไอคอนเส้น Lucide (ISC License) ฝังในไฟล์ ใช้งานออฟไลน์ได้
machine-dashboard.html      ลิงก์เดิม — พาไปหน้าใหม่ให้อัตโนมัติ
tests/                      ทดสอบความปลอดภัยของข้อมูล (node tests/run.js) รันอัตโนมัติก่อน deploy ทุกครั้ง
docs/                       เอกสารออกแบบและสถานะงาน
firestore.rules             กติกาสิทธิ์ของฐานข้อมูล
firebase.json / .firebaserc ตั้งค่า Firebase Hosting
```

## เซิร์ฟเวอร์ (Firebase: pt-job-request)

- ข้อมูลทั้งหมดเก็บที่ Cloud Firestore (asia-southeast1) ทุกเครื่องเห็นข้อมูลชุดเดียวกันแบบเรียลไทม์
- เข้าสู่ระบบด้วยรหัสพนักงาน + PIN 6 หลัก (Firebase Authentication) ใช้บัญชีเดียวกันทั้งสองระบบ
- หน้าแจ้งซ่อมใช้ได้โดยไม่ต้องล็อกอิน เลขที่ MR26-xxxx รันจากตัวนับบนเซิร์ฟเวอร์
- สิทธิ์การอ่าน/เขียนคุมด้วย `firestore.rules`
- เปิดเว็บ: GitHub Pages https://jittrakan-k.github.io/ptdrequest/ และ Firebase Hosting https://pt-job-request.web.app (หลัง deploy)

Deploy ขึ้น Firebase Hosting (ทำบนคอมที่ติดตั้ง Node.js แล้ว):

```
npm install -g firebase-tools
firebase login
firebase deploy
```


ลิงก์ออนไลน์
- ต้นแบบ HTML: https://claude.ai/artifact/DpFRd21WFGHKnrJBSA37GU
- เอกสารออกแบบ: https://claude.ai/artifact/Ryn173ZFW6kTfff3p5d9Vn
- SharePoint site: https://namikiprecision.sharepoint.com/sites/pro-tech
