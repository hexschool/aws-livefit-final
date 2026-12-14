# LiveFit AWS 最終作業

> **教練授權分支，供本機試用。** 這個版本由管理員授予教練資格。要照 W10、W11 原步驟練習，請用課程指定版 `ab07c61`。

這份 repo 提供完整的前端與 Node.js API。請將它部署到自己的 AWS，完成課程網站「13. 最終作業」的配置需求，再提交自查結果截圖。

功能包含會員登入、教練照片上傳、課程與堂數管理，以及報名通知。使用東京 `ap-northeast-1`，串接 EC2、RDS、S3、SES、ECR 與 Nginx HTTPS。

## 專案內容

| 位置 | 用途 |
|---|---|
| `frontend/`、`backend/` | 已完成的網站與 API |
| `Dockerfile` | 將前後端建成一個部署映像 |
| `deploy/` | AWS 部署需要的環境、Compose、Nginx、IAM 與 S3 CORS 範本 |
| `scripts/` | 依網站網址執行自查 |
| `docker-compose.yml` | 本機預覽環境 |
| `test/`、`.github/` | 程式與檢查器的自動測試；學生不需修改 |

AWS 部署方式見 [部署說明](deploy/README.md)。配置需求、示意圖與情境講解請看課程網站。

## 本機預覽（選用）

需要 Docker Compose 與 Node.js 20.19+；正式映像使用 Node.js 24。在 repo 根目錄執行：

```sh
npm ci
npm --prefix backend ci
docker compose -p livefit-coach-preview up -d --build --wait
node backend/scripts/init-local-aws.js
docker compose -p livefit-coach-preview exec -T backend npm run db:seed
docker compose -p livefit-coach-preview exec -T backend node scripts/seed-preview.js
```

開啟 <http://localhost:3080>。本機使用 PostgreSQL 與 AWS 模擬器，不會建立 AWS 資源或真的寄信。

### 用兩個分頁試玩教練授權

同一部電腦用下列兩個網址，兩個分頁各自保留登入狀態。密碼皆為 `LiveFit2026`，僅限本機模擬器。

| 分頁 | 測試帳號 | 操作 |
|---|---|---|
| [最高管理者](http://localhost:3080/admin/users) | `admin@example.test` | 找到林小宇，按「編輯角色」，勾選「教練」並儲存 |
| [一般會員](http://127.0.0.1:3080/user/dashboard) | `member@example.test` | 切回分頁，點「教練介面」，填寫自己的資料 |

1. 尚未授權時，會員只能使用會員功能。直接開 [教練頁](http://127.0.0.1:3080/coach/profile) 會回到會員頁。
2. 在「編輯角色」勾選「教練」，保留原來的「一般會員」。切回會員分頁，林小宇可報名課程，也能管理自己的教練資料、課程與分潤。
3. 在林小宇那一列按「個人權限」，取消「課程分潤」並儲存。只有林小宇看不到分潤。按「恢復角色預設」再儲存，就能讓他重新跟隨角色。
4. 到 [編輯教練角色](http://localhost:3080/admin/roles/coach/edit) 勾選服務，影響掛上這個角色的會員。同一人可以掛多個角色，服務合併後再套用個人設定。變更這個人掛的角色會重設個人設定，須先確認。
5. 想讓助教協助審核，到 [角色管理](http://localhost:3080/admin/roles) 新增「助教」，英文名稱填 `assistant`，只勾選「使用者管理」。再回使用者管理指派此角色。助教可授予或撤銷一般會員的教練資格，不能調整自己、受保護的帳號、個人權限或其他後台角色。
6. 當會員失去最後一項教練服務，公開教練頁會隱藏，停止接受新報名。既有課程、報名與教練資料都保留。切回會員分頁或重新整理就能看到變化。
7. 用最高管理者點會員那一列的「異動紀錄」，查看指派角色、個人加開或停用的時間與操作人。要查整個角色開放了哪些服務，請到 [角色管理](http://localhost:3080/admin/roles) 點同一角色的「異動紀錄」。首次操作前會顯示「尚無權限異動紀錄」。

停止預覽請執行 `docker compose -p livefit-coach-preview stop`。重建模擬器後需重新執行初始化，本機圖片不會永久保存。

### 開發備註

- 後台請求依序通過登入、權限檢查及 [欄位驗證](backend/validators)。Controller 只傳遞驗證過的資料與目前使用者，Service 負責業務規則，Repository 負責資料庫。更新教練簡介與技能使用同一筆交易。
- `GET /api/admin/permission/history` 限有 `admin_role_management` 的人呼叫。用 `type=user&target=會員UUID` 或 `type=role&target=角色代碼` 查詢。每次最多回傳 10 筆，由新到舊。有下一頁時，把 `next` 字串原樣傳給 `before`。異動前後值來自當時的紀錄，操作人姓名及權限代碼對應的中文名稱取自現有資料。可展開操作人 ID 核對身分。
- `USER_ROLE` 記錄每個人掛的角色，`ROLE_RANGE` 對應 `SYSTEM_RANGE` 裡可勾選的服務。`USER_RANGE` 只記錄個人加開或停用的項目。教練服務須先有教練角色或具教練服務的角色。
- `GET /api/users/profile` 回傳目前授權。每次受保護的請求都重新查權限。`USER.role` 只在首次匯入舊資料時讀取，JWT 與個人資料中的 `role` 僅供相容顯示。
- [通用計算](backend/services/rbac.js) 合併角色與個人例外。[教練規則](backend/services/coach-policy.js) 判斷個人能否加開教練服務。公開清單與新報名依 `COACH.is_active` 篩選。
- [角色服務](backend/services/role.js) 和 [個人授權](backend/services/permission.js) 共用 [資料存取層](backend/repositories/permission.js)。後台變更在交易內依序執行，重查操作者權限，將異動前後值、操作人、時間與目標寫入 `PERMISSION_AUDIT`。失敗一併回復，相同設定不重複記錄。
- 教練技能清單維持公開讀取，寫入改走 `/api/admin/skills`。只有能編輯教練資料的人可取得新的照片上傳網址。
- 本機 Compose 啟動時自動套用權限 Migration。關閉自動同步的既有資料庫，先備份並暫停舊程式寫入，在專案根目錄執行 `npm --prefix backend run db:rbac`。執行紀錄放在 `RBAC_MIGRATION`，只執行未套用的版本。升級保留角色與個人設定，不建立管理員。正式環境須另行指定初始管理者，請勿使用測試帳密。
- [權限資料表](backend/db/migrations/sqls/001-permission-schema.sql) 將功能群組、權限定義與兩者的關聯分開。角色與個人勾選送的是 API 回傳的 `SYSTEM_RANGE.id`。資料庫負責產生 ID，程式使用英文代碼。
- 新增功能時，在 [migrations](backend/db/migrations) 新增時間戳記命名的 TypeORM Migration 和對應的 SQL，依 [現有範例](backend/db/migrations/sqls/002-livefit-permissions.sql) 登記代碼、中文名稱與說明，再依代碼關聯到群組。保留已套用的檔案。只有明確授予的角色或個人才會取得新權限。
- 後端路由檢查權限，讀寫都限制資料範圍。前端在 [教練頁面](frontend/src/config/coachPages.js) 或 [後台頁面](frontend/src/config/adminPages.js) 填入相同代碼，角色與個人權限視窗會從 API 取得選項。
- 測試會建立大量假資料，請先停止預覽。另用 `-p livefit-coach-tests` 重跑上述啟動與初始化步驟，再執行 `API_BASE_URL=http://localhost:3080 npm test`、`API_BASE_URL=http://localhost:3080 npm run test:aws` 和 `npm run test:checker`。

## 自查與繳交

自查只能用**自查專用的唯讀身分**執行。root、admin，或任何權限超出範本的身分都會在第一步被拒絕。先建立這個身分：

1. IAM → Policies → Create policy → JSON，貼上 [deploy/iam/final-check-policy.json](deploy/iam/final-check-policy.json)，把所有 `YOUR_ACCOUNT_ID` 換成自己的 12 碼帳號 ID（Console 右上角帳號選單），其餘不要改，命名 `livefit-final-check`。範本只有唯讀查詢加上開啟自己 CloudShell 與上傳檔案的權限。依 AWS 文件，[EC2 的 Describe 動作不支援 resource-level 權限](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/iam-policy-structure.html#ec2-supported-iam-actions-resources)、[CloudShell 的 CreateEnvironment 只接受 `Resource: *`](https://docs.aws.amazon.com/cloudshell/latest/userguide/sec-auth-with-identities.html)、[STS GetCallerIdentity 沒有資源型別](https://docs.aws.amazon.com/service-authorization/latest/reference/list_awssecuritytokenservice.html)，所以這三類保留 `*`；其餘都限在自己帳號（ARN 帳號段，S3 用 [`aws:ResourceAccount`](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html#condition-keys-resourceaccount) 條件），符合 [IAM 最小權限原則](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html#grant-least-privilege)，自查會檢查這一點。
2. IAM → Users → Create user，命名 `livefit-checker`，勾選 Console 存取；權限只附加 `livefit-final-check`，不加入任何 group、不附加其他 policy。Console 為「下次登入須重設密碼」自動附加的 [`IAMUserChangePassword`](https://docs.aws.amazon.com/aws-managed-policy/latest/reference/IAMUserChangePassword.html) 是唯一例外（只允許改自己的密碼），自查會略過它。
3. 登出 Console，改用 `livefit-checker` 登入，再開 CloudShell 或設定本機 CLI profile。

接著在該身分已登入的終端、repo 根目錄執行：

```sh
npm run check:final -- https://你的網站
```

需要 Node.js 20.19+ 與 AWS CLI v2。執行自查不需 `npm install`，不需填 JSON；有多個資源候選時，依提示選擇。使用命名 profile 時可加 `--profile 你的設定名稱`。

自查啟動時會讀取目前身分掛的所有 policy，只要出現範本以外的 Allow 就列出並中止；終端第一行 `[身分]` 會顯示身分類型與 policy 數量。自查只讀取網站與 AWS 設定，不建立資源或寄信。它檢查 HTTPS、readiness、網路、EC2、RDS、S3、SES 寄件身分、ECR 與預算；不包含監控，也不代表所有網站功能都已實測。

完成後只提交一張終端截圖，包含：

- 執行指令與自己的 HTTPS 網址。
- **通過 25／需修正 0／無法檢查 0** 的最後統計。

「需修正」請依提示調整；「無法檢查」先確認登入、查詢權限或網路，再重跑。詳細報告在 `artifacts/final-check/report.html`，留作排錯，不需交件。

### 使用東京 CloudShell

先在本機 repo 根目錄打包自查程式：

```sh
tar -czf livefit-selfcheck.tar.gz scripts/check-final.js scripts/discover-final.js
```

到東京 CloudShell 的 **Actions → Upload file** 上傳，再執行：

```sh
mkdir -p ~/livefit-selfcheck
tar -xzf ~/livefit-selfcheck.tar.gz -C ~/livefit-selfcheck
cd ~/livefit-selfcheck
node scripts/check-final.js https://你的網站
```

之後只需重跑最後一行；更新程式時換一個壓縮檔名重新上傳，並使用相同的新檔名解壓。CloudShell 沿用 Console 身分，無須貼上 AWS key；因此 Console 必須是 `livefit-checker` 登入，用 admin 或 root 登入的 CloudShell 會被拒絕。

## 使用範圍

本版為教學示範，請使用測試資料；購買堂數沒有串接金流。原方案管理 API 仍保留課程的公開管理方式，不能直接作為商用網站。SES Sandbox 的寄件與收件地址都需完成驗證；AWS key、密碼與 `.env.aws` 不提交 Git。
