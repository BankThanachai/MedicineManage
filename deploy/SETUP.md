# เปิดระบบบน droplet

ระบบอยู่ที่ `/opt/medicine` บน droplet เดียวกับ FitWork (`/opt/fitwork`) ใช้ร่วมกันแค่ Caddy ของเครื่อง
Database, รหัสผ่าน, backup และ port (3002, 5433) แยกกันทั้งหมด

คำสั่งในหน้านี้พิมพ์ใน Terminal บน Mac ทั้งหมด

**สถานะ (30/12/2569):** ติดตั้งแล้วที่ https://medicine.gofitwork.com ทำครบทุกข้อ ยกเว้นข้อ 7 (backup ทุกวัน) ซึ่งยังไม่เปิดในช่วงทดสอบ ให้เปิดก่อนเริ่มใส่ข้อมูลจริง

## ติดตั้งครั้งแรก

### 1. ให้ GitHub build image

push ขึ้น `main` แล้วรอให้แท็บ [Actions](https://github.com/BankThanachai/MedicineManage/actions) เป็นสีเขียว
image เป็น public ตาม repo droplet จึงดึงได้โดยไม่ต้อง login

### 2. เช็คเครื่อง

```bash
ssh root@medicine.gofitwork.com "free -h; df -h /; docker stats --no-stream; caddy version; echo; echo 'บรรทัดถัดจากนี้ต้องว่าง:'; ss -ltnH | grep -E ':(3002|5433) '"
```

ควรมี RAM (available) เหลืออย่างน้อย 700 MB และดิสก์ว่างอย่างน้อย 8 GB (image ราว 2.3 GB และเก็บเวอร์ชันก่อนหน้าไว้ 1 ตัว)

### 3. สร้างโฟลเดอร์และส่งไฟล์ขึ้นไป

```bash
ssh root@medicine.gofitwork.com "install -d -m 750 -o deploy -g deploy /opt/medicine"
```

```bash
scp -i ~/.ssh/fitwork_deploy deploy/docker-compose.yml deploy/deploy.sh deploy/backup.sh deploy@medicine.gofitwork.com:/opt/medicine/
```

### 4. เปิดระบบ

```bash
ssh -i ~/.ssh/fitwork_deploy deploy@medicine.gofitwork.com /opt/medicine/deploy.sh
```

ครั้งแรกจะสร้าง `/opt/medicine/.env` พร้อมรหัสผ่าน database แบบสุ่มให้เอง ห้ามเปลี่ยน `POSTGRES_PASSWORD` หลังจากนี้
ถ้าอยากให้มีชื่อโรงพยาบาลบน PDF ให้ใส่ที่ `HOSPITAL_NAME` แล้วรันคำสั่งนี้อีกครั้ง

### 5. สร้างผู้ดูแลระบบคนแรก

เปลี่ยน username ชื่อ และนามสกุลเป็นของจริง ระบบจะแสดงรหัสผ่านให้ครั้งเดียว อย่าใช้ชื่อ `admin` เพราะเดาง่าย

```bash
ssh -i ~/.ssh/fitwork_deploy deploy@medicine.gofitwork.com "cd /opt/medicine && docker compose exec -T web node dist/create-admin.mjs <username> <ชื่อ> <นามสกุล>"
```

### 6. เปิด HTTPS ใน Caddy

ไฟล์นี้ FitWork ใช้อยู่ด้วย คำสั่งจึงสำรองไฟล์เดิมก่อน และถ้าไฟล์ใหม่ผิดจะคืนไฟล์เดิมให้โดยไม่ reload

```bash
ssh root@medicine.gofitwork.com 'bash -s' < deploy/caddy.sh
```

เปิด https://medicine.gofitwork.com แล้วเข้าสู่ระบบ จากนั้นเช็คว่า https://api.gofitwork.com/api/v1 ยังตอบปกติ

### 7. ตั้ง backup ทุกวันตี 2

เวลาของ droplet เป็น UTC จึงตั้งเป็น 19:00 ซึ่งตรงกับตี 2 เวลาไทย (เช็คได้ด้วยคำสั่ง `date` บน droplet)

```bash
ssh -i ~/.ssh/fitwork_deploy deploy@medicine.gofitwork.com "(crontab -l 2>/dev/null | grep -v /opt/medicine/; echo '0 19 * * * /opt/medicine/backup.sh >> /opt/medicine/backups/cron.log 2>&1') | crontab - && crontab -l"
```

### 8. ย้ายรายชื่อยาจากเครื่องนี้ (ไม่บังคับ)

ย้ายเฉพาะชื่อยา ไม่รวมผู้ใช้ ใบเบิก และยอด ทำได้ครั้งเดียวตอนที่ยังไม่มียาในระบบ

```bash
docker compose exec -T db psql -U medicine medicine -c 'COPY (SELECT generic,strength,"nameKey",form,unit FROM "Drug" WHERE "deletedAt" IS NULL ORDER BY id) TO STDOUT' | ssh -i ~/.ssh/fitwork_deploy deploy@medicine.gofitwork.com "cd /opt/medicine && docker compose exec -T db psql -U medicine medicine -c 'COPY \"Drug\"(generic,strength,\"nameKey\",form,unit) FROM STDIN'"
```

## อัปเดตเวอร์ชัน

push ขึ้น `main` รอ Actions เป็นสีเขียว แล้วรันคำสั่งเดียวกับข้อ 4 ระบบจะ backup ก่อน และถ้าเวอร์ชันใหม่เปิดไม่ขึ้นจะกลับไปใช้ตัวเดิมให้เอง
ถ้าแก้ไฟล์ในโฟลเดอร์ `deploy` ให้ส่งไฟล์ขึ้นไปใหม่ตามข้อ 3 ก่อน

## Backup

เก็บไว้ที่ `/opt/medicine/backups` แบบละ 14 ไฟล์ล่าสุด แต่ยังอยู่เครื่องเดียวกับ database ให้ดึงลง Mac เป็นประจำ

```bash
rsync -av -e "ssh -i ~/.ssh/fitwork_deploy" deploy@medicine.gofitwork.com:/opt/medicine/backups/ backups/droplet/
```

กู้คืน (ข้อมูลหลังเวลาของไฟล์นั้นจะหายไป ให้รัน `/opt/medicine/backup.sh before-restore` ก่อน)

```bash
ssh -i ~/.ssh/fitwork_deploy deploy@medicine.gofitwork.com "cd /opt/medicine && docker compose stop web && docker compose exec -T db pg_restore -U medicine -d medicine --clean --if-exists --single-transaction --exit-on-error < backups/<ชื่อไฟล์>.dump; docker compose start web"
```

## เมื่อมีปัญหา

| อาการ | ดูที่ |
| --- | --- |
| เว็บไม่ขึ้น | `cd /opt/medicine && docker compose ps && docker compose logs --tail=100 web` |
| Export PDF ไม่สำเร็จ | `docker stats --no-stream` ถ้า RAM ของ `medicine-web-1` เต็ม ให้เพิ่ม RAM ของ droplet แล้วเพิ่ม `mem_limit` |
| อยากปิดคลังยาชั่วคราว | `cd /opt/medicine && docker compose stop` (ข้อมูลไม่หาย FitWork ไม่กระทบ) |
| ต่อ DBeaver | ใช้ SSH tunnel เข้า droplet แล้วต่อ `127.0.0.1` port `5433`, database และ user ชื่อ `medicine` |
