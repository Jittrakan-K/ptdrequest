# ระบบแจ้งซ่อมเครื่องจักร บน Power Apps – สถานะงาน

แยกจากต้นแบบ HTML (PT Workspace) — ต้นแบบ HTML ใช้เป็น "spec" อ้างอิงเท่านั้น งานสร้างจริงทำบน Microsoft Power Platform

## เอกสารและลิงก์
- เอกสารออกแบบ (Claude Doc): https://claude.ai/artifact/Ryn173ZFW6kTfff3p5d9Vn — SharePoint List 4 รายการ, ขั้นตอน M0–M5, หน้าจอ Power Apps 7 หน้า, Flow F1–F5, QR Code, License, แผนเฟส (ยังไม่ได้อัปเดตตามการตัดสินใจด้านล่าง)
- ต้นแบบ HTML (อ้างอิง UI/flow): https://claude.ai/artifact/DpFRd21WFGHKnrJBSA37GU
- SharePoint site ที่ใช้: Production Technology — https://namikiprecision.sharepoint.com/sites/pro-tech (Private group, 11 members; Fen สร้าง List ได้)

## วิธีทำงาน
- Fen ใช้ Claude ในแผงข้าง Edge ลงมือคลิกใน Power Automate/SharePoint (login อยู่แล้ว) — คนละบทสนทนากับแชทในโปรเจกต์นี้ ข้อมูลไม่เชื่อมกัน → แชทโปรเจกต์ใช้วางแผน/ออกแบบ/บันทึกไฟล์นี้ และเขียน "คำสั่งสำเร็จรูป" ให้ copy ไปวางในแผงข้าง; แผงข้างลงมือทำ (ตรวจข้อมูลจริงใน SharePoint ก่อนเริ่มทุกครั้ง) แล้วส่งรายงานกลับมา
- แผงข้างมีงานที่ออกแบบเพิ่มเองบางส่วน (RR-F2, RR-Daily) — พักไว้จนกว่า RR-F1 ส่วน A+B ผ่าน; แอป Power Apps ก็พักไว้
- ทดสอบ Flow โดยเพิ่มรายการใน SharePoint ตรง ๆ (ยังไม่มีแอป)

## ขอบเขตที่ตกลงแล้ว
- เฟสแรก: ครบตั้งแต่แจ้งซ่อม (M0) จนปิดงาน (M5) + อนุมัติ + แจ้งเตือน + RepairLog; นอกเฟสแรก: F5 เตือนงานค้าง, Power BI, เชื่อมหัวข้อ PM
- ใช้เฉพาะ connector มาตรฐาน: SharePoint, Teams, Outlook, Approvals, Office 365 Users
- เก็บข้อมูลบน SharePoint List (ไม่ใช้ Dataverse)

## การตัดสินใจ
- รหัสเครื่อง: Title = อักษรพื้นที่ + รหัส (FR- / OPT- / GM-) ใช้เป็นคีย์ภายใน/QR เพราะรหัสซ้ำข้ามพื้นที่ 4 คู่; **หน้าแอปแสดง MachineCode (รหัสตามทะเบียน)**
- MachineStatus ภาษาอังกฤษ: In Use / Breakdown / Under PM / Standby / Unused / Cancelled — เริ่มต้น In Use; F1 ตั้ง Breakdown, F4 คืน In Use
- แจ้งหลายเครื่อง: แผน A — เลือกได้หลายเครื่อง กดส่งครั้งเดียว สร้างใบละ 1 เครื่อง ผูกด้วย `GroupNo`
- ข้อมูลทะเบียน: ตัด * ออก, ชื่อเครื่องคงตามทะเบียน, รหัสเว้นวรรคคงไว้ (QR encode %20), DDF-013 → SDF-013
- RepairRequests: Choice ภาษาอังกฤษ ยกเว้น Symptoms ภาษาไทย
- **ผู้แจ้งไม่ต้องกรอกชื่อ**: แอปใส่ RequesterName = User().FullName, อีเมลจาก Created By, แผนกดึงจาก Office 365 Users (ต้องให้ Operator มีบัญชี M365 ของตัวเอง)
- JobTitle ใน M365 มีเกรดติดมา (เช่น "G6 PRO TECHNOLOGY ENGINEER 2") — ใช้ตรวจเกรดผู้อนุมัติได้ในอนาคต
- **แจ้งเตือนทีมซ่อมบำรุง**: แชท Teams (Flow bot) ถึง naruebodee.chaithong@orbray.co.th และ sutthipong@orbray.co.th — Flow bot Recipient ได้ทีละ 1 คน
- **หาผู้อนุมัติไม่เจอ**: แจ้งผู้แจ้ง และ sutthipong@orbray.co.th แล้ว Terminate (Cancelled)
- **Request No. รันอัตโนมัติ**: Title แสดงเป็น "Request No." — `<FR/OPT/GM>-M<yy>-<001>` รันแยกพื้นที่ เริ่มใหม่ทุกปี; ลำดับ = จำนวนใบพื้นที่เดียวกัน ปีเดียวกัน ที่ ID ≤ ID ใบนี้ → **ห้ามลบใบแจ้งซ่อม** (ใช้ Not Proceeding / Rejected แทน) — พบเลขซ้ำ GM-M26-007 (ID 31 และ 37) ในข้อมูลทดสอบ น่าจะเพราะมีการลบรายการระหว่างนั้น → ยืนยันว่าต้องจำกัดสิทธิ์ลบ (Fen ประสานเจ้าของไซต์เอง); ก่อนใช้จริงลบรายการ TEST ทั้งหมดครั้งเดียว แล้วห้ามลบอีก
- **Area ของใบแจ้งซ่อมดึงจากเครื่อง (Machine lookup → Machines.Area)** ไม่ให้ผู้แจ้งเลือกเอง
- **Corrective (สำหรับรายงาน)** = 01 Breakdown + 02 Abnormality (03 Modification ไม่นับ) — ส่งให้แผงข้างแล้ว 11 พ.ย.
- Pilot: แนะนำ Optical (87 เครื่อง) — ยังไม่ตัดสินใจ

### สายอนุมัติ (ตามระเบียบโรงงาน)
- **ฝั่งผู้แจ้ง**: Checked (G3 ขึ้นไป) → Approved (Manager ของพื้นที่)
- **ฝั่งรับงาน (ซ่อมบำรุง)**: Checked (G5 ขึ้นไป) → Approved (Manager ฝั่งรับงาน) — อนุมัติ **ตอนรับงาน** ก่อนมอบหมายช่าง (M1)
- งานปกติ (02 Abnormality / 03 Modification): Status Pending Check → Pending Manager → Pending Receive → Waiting; ไม่ผ่านขั้นใด = Rejected + แจ้งผู้แจ้ง
- **01 Breakdown**: ข้ามฝั่งผู้แจ้ง → Waiting ทันที + แจ้งทีมซ่อม; **ฝั่งรับงานอนุมัติตามหลัง** ไม่บล็อกการซ่อม
- **ค่าใช้จ่ายซื้ออะไหล่ (M3)**: ฝั่งผู้แจ้ง Checked G3+ → Approved Manager — ApprovalStatus Pending Check → Pending Manager → Approved / Not Proceeding
- **ผลอนุมัติ 3 ทาง (ใน Flow แล้ว ตั้งแต่ 3 พ.ย.)**: Approve → ไปต่อ; Reject → Rejected + แจ้งผู้แจ้ง + Terminate; outcome ว่าง/อื่น → ไม่ตั้ง Rejected แต่ส่งการ์ดให้ผู้ดูแลปิดงานเป็น Not Proceeding
- **Reject ต้องมีเหตุผลเสมอ (ยืนยัน 11 พ.ย.)**: ถ้าความเห็นสั้นกว่า 10 ตัวอักษร Flow ส่งการ์ดให้ผู้ Reject กรอกเหตุผลเพิ่ม (≥ 10 ตัวอักษร) → ได้เหตุผลแล้วจึงตั้ง Rejected; ไม่กรอกภายใน 14 วัน → ยกเลิกโดยไม่ตั้ง Rejected
- **List `Approvers` (✅)**: Title = Area ของเครื่อง + แถว `Maintenance`; Checkers (Person หลายคน), Manager (Person); ตอนนี้ชื่อทดสอบ (Checker = Jittrakan Katprasat, Manager = Sutthipong Maneesakorn)
- คอลัมน์อนุมัติ (✅): ReqCheckedBy/At, ReqApprovedBy/At, ReceiveStatus, RecCheckedBy/At, RecApprovedBy/At, CostCheckedBy/At + ApprovedBy/At, ApprovalComment

## ผลตรวจ License (1 พ.ย. 2026)
- Power Automate for Office 365 + Power Automate Free; Standard connectors ✓ / Premium ✗

## ✅ List Machines เสร็จ (2 พ.ย. 2026)
- 743 รายการ (Ferrule 292, Optical 87, Motor 364); Area (Choice 3), MachineStatus (Choice 6, default In Use); Index: Title, Area

## ✅ List RepairRequests (2 พ.ย. 2026)
- Title = "Request No."; 25 คอลัมน์จาก Excel + Date and time 10 คอลัมน์
- Status (11): Pending Check (default), Pending Manager, Pending Receive, Waiting, Inspecting, Pending Approval, Waiting for Parts, Repairing, Closed, Not Proceeding, Rejected
- Machine (Lookup + MachineCode, MachineName), Technicians (Person หลายคน), TPMFix, Area (Choice 3) + 12 คอลัมน์อนุมัติ; Index: Area, Created By, Machine, ReportedAt, Status
- รายการทดสอบเก่า ID 31, 33, 34, 37 ปิดเป็น Not Proceeding ("รายการทดสอบ - ปิด") แล้ว 11 พ.ย.

## 🔧 Flow `RR-F1 แจ้งซ่อมใหม่`
- ✅ ส่วนต้น: Trigger → Get Machine → Machine Area → Get Area Approvers → Checker Emails → Checker Email List → Manager Email → No Approvers → Area Prefix → Year Start UTC → Count Same Area → Request No → Is Breakdown (True: Set Waiting / False: Set Pending Check)
- 🔧 **ส่วน A (ฝั่งผู้แจ้ง)** — กำลังทดสอบ (11 พ.ย.) ด้วยเครื่อง MNP-001 (Motor), 02 Abnormality:
  - TC1 อนุมัติผ่าน 2 ขั้น → Pending Receive: ใบ ID 39 / GM-M26-009 รอ Jittrakan Approve แล้ว Sutthipong Approve
  - TC2 Reject ขั้น Checked พร้อมเหตุผล ≥ 10 ตัวอักษร → Rejected + ApprovalComment + ผู้แจ้งได้ ❌
  - TC3 Reject ขั้น Manager ไม่ใส่เหตุผล → การ์ดขอเหตุผลส่งถึงผู้ Reject → กรอกแล้ว Rejected พร้อมเหตุผลนั้น
- [ ] **ส่วน B (ฝั่งรับงาน)**: Breakdown True → แจ้งทีมซ่อม 2 คน + MachineStatus = Breakdown; หลัง Is Breakdown → Get Maintenance Approvers → Rec Check → Rec Manager → ReceiveStatus Approved; งานปกติ → Status Waiting + แจ้งทีมซ่อม; ไม่ผ่าน: ReceiveStatus Rejected (งานปกติ Status Rejected + แจ้งผู้แจ้ง) — ต้องใช้ชื่อ/อีเมล G5+ และ Manager ฝ่ายรับงาน

## บทเรียน
- Excel → SharePoint: คอลัมน์ว่างในแถวแรก ๆ ทำให้แถวหลังนำเข้าไม่ได้; วันที่+เวลานำเข้าเป็น Number → สร้างเอง; แถวตัวอย่างครอบคลุมทุกค่า Choice → ดึงตัวเลือกให้เอง; Lookup ดึงคอลัมน์ Choice ไม่ได้
- Power Automate (new designer): สูตรใส่ผ่าน `/` → Insert expression; dynamic content จาก Get items ทำให้โดนครอบ For each → เลือกจาก trigger; Update item: Clear all แล้วติ๊กเฉพาะช่องที่เขียน; Condition ช่องค่าต้องพิมพ์เอง
- Teams Flow bot: Recipient ได้ทีละ 1 คน
- Approval "Start and wait" จบได้โดยไม่มี outcome (เช่น กด Cancel request ในแอป Approvals แท็บ Sent — Flow owner = Sutthipong เป็นผู้ขอของทุกคำขอ) → ตอบจากแท็บ Received เท่านั้น
- ทดสอบ Flow: Test → Manually แล้วเพิ่มรายการใหม่หลังจากนั้น; trigger อาจช้า 1–5 นาที

## ขั้นถัดไป
1. ทดสอบส่วน A ให้ผ่าน 3 เคส → ส่วน B
2. แอป Power Apps หน้าแจ้งซ่อม (จุดเริ่มทดลองใช้จริงได้ = F1 + แอปแจ้งซ่อม)
3. List Technicians, RepairLog; หน้าช่าง + F2; F3 (ค่าใช้จ่าย 2 ระดับ), F4
4. ทดสอบภายใน 5 สถานการณ์ → ใส่ชื่อผู้อนุมัติจริง + ลบ TEST + QR + คู่มือ 1 หน้า → Pilot 1 พื้นที่ (2–4 สัปดาห์ คู่กับวิธีเดิม) → ขยายทุกพื้นที่

## ยังไม่ระบุ (ต้องได้จาก Fen)
- ชื่อ + อีเมล ฝ่ายรับงาน: Checker G5+ และ Manager (แถว Maintenance)
- อีเมลช่าง 5 คน (Nanthapong, Sutthinan, Sarawut, Voravit, Nawapon) สำหรับ List Technicians
- รายชื่อจริง Checker (G3+) และ Manager แต่ละพื้นที่
- Operator มีบัญชี Microsoft 365 ทุกคนหรือใช้บัญชีกลาง
- พื้นที่ Pilot
