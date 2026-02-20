# GameVault - Deployment Documentation

**Live Application:** https://tian-game-vault.com

---

## Domain Name + Registrar

- **Domain Name:** tian-game-vault.com
- **Registrar:** Hostinger
- **DNS Nameservers:** ns1.dns-parking.com, ns2.dns-parking.com

---

## Hosting Provider

- **Provider:** Hostinger Premium Web Hosting
- **Server:** srv1776.hstgr.io
- **Control Panel:** hPanel (Hostinger's control panel)
- **Access:** File Manager via hPanel or FTP

---

## Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript ES6+
- **Backend:** PHP 8.x with PDO
- **Database:** MySQL 8.0
- **Server:** Apache (via Hostinger)
- **Other:** Fetch API, Cookies for persistence, JSON for data exchange

---

## Database Type + Where It Is Hosted

- **Database Type:** MySQL 8.0
- **Hosted On:** Hostinger MySQL Server (srv1776.hstgr.io)
- **Database Name:** u579280620_GameVault
- **Database User:** u579280620_gameuser
- **Access Tool:** phpMyAdmin (via hPanel)
- **Connection:** Uses PDO with localhost (same server as web files)

---

## How to Deploy and Update the App

### Initial Deployment

1. **Set Up Domain**
   - Log into Hostinger hPanel
   - Add domain in Domains section
   - Point domain to hosting account

2. **Create Database**
   - Go to Databases → MySQL Databases in hPanel
   - Click "Create a New MySQL Database And Database User"
   - Enter database name and username
   - Set a strong password
   - Click Create (user automatically gets ALL PRIVILEGES)

3. **Import Database Schema**
   - Click "Enter phpMyAdmin" for your database
   - Go to SQL tab
   - Paste contents of `schema.sql`
   - Click Go to create the games table

4. **Upload Files**
   - Go to Files → File Manager in hPanel
   - Navigate to `public_html/`
   - Upload: `index.html`, `style.css`, `app.js`, `api.php`, `db_config.php`

5. **Configure Database Connection**
   - Edit `db_config.php` in File Manager
   - Update production credentials:
     ```php
     $host = 'localhost';
     $db   = 'u579280620_GameVault';
     $user = 'u579280620_gameuser';
     $pass = '[your password]';
     ```

6. **Test**
   - Visit https://tian-game-vault.com/index.html
   - Test adding/editing/deleting a game

### Updating the App

**To Update Code:**
1. Edit files locally
2. Log into Hostinger File Manager
3. Navigate to `public_html/`
4. Delete old file or click Edit
5. Upload/save new version
6. Clear browser cache (Ctrl + Shift + R) and test

**To Update Database:**
1. Log into phpMyAdmin via hPanel
2. Run ALTER TABLE SQL commands in SQL tab
3. Test changes

---

### Security Strategy

1. **Version Control Protection**
   - `db_config.php` is listed in `.gitignore`
   - Database passwords never committed to GitHub repository
   - Production credentials only stored on server

2. **Files Excluded from Git:**
   ```
   db_config.php
   .env
   *.sql.backup
   test_db.php
   ```

3. **How Credentials Are Stored**
   - Local environment: `db_config.php` on local machine only
   - Production environment: `db_config.php` uploaded via Hostinger File Manager
   - Each environment has separate credentials file

4. **Updating Passwords**
   - Change password in Hostinger hPanel → MySQL Databases
   - Update `db_config.php` locally with new password (never commit)
   - Re-upload to production via File Manager

---