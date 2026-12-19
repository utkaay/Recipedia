# Recipedia

Recipedia is a personal recipe notebook for creating, organizing, and browsing recipes on a mobile device.

[First-time setup](#getting-started) · [Run the app](#how-to-run-recipedia) · [Connect a phone](#use-a-phone-or-emulator) · [Troubleshooting](#troubleshooting)

## Features

- Create a private account with six starter recipes.
- Add, view, edit, and delete recipes with optional photos.
- Search by name, filter by category, and see recipe counts on Home.
- Change your theme or password, reset a forgotten password by email, or delete your account.

## Tech Stack

React Native and Expo display the app. Node.js and Express handle requests. Prisma connects the server to PostgreSQL, where accounts and recipes are saved.

## Project Structure

The project folder contains `src` (screens), `backend` (server), and `package.json` (commands). Open all command windows here.

## Getting Started

### First-time setup on Windows

Already configured? Skip to [How to run Recipedia](#how-to-run-recipedia).

1. Install [Node.js 24](https://nodejs.org/en/download) and [PostgreSQL 17](https://www.postgresql.org/download/windows/). Include **pgAdmin 4**, keep port `5432`, and save your administrator password.
2. If you received a ZIP, right-click it and choose **Extract All**. Open the project folder in File Explorer.
3. Click the address bar, type `cmd`, and press **Enter**. In Command Prompt, run each line separately and wait for it to finish.

```bat
npm ci
npm ci --prefix backend
if not exist .env.local copy .env.example .env.local
if not exist backend\.env copy backend\.env.example backend\.env
```

### Create the database

1. Open **pgAdmin 4**, expand **Servers**, and double-click **PostgreSQL 17**. Enter your administrator password if prompted.
2. Right-click **Login/Group Roles** and select **Create → Login/Group Role**. Name it `recipedia_user`.
3. Under **Definition**, set a long, unique password using letters and numbers. Under **Privileges**, turn on **Can login?** and save.
4. Right-click **Databases** and select **Create → Database**. Name it `recipedia`, choose `recipedia_user` as owner, and save.

### Connect the app

Run the first command to generate two private keys. The second opens the server settings in Notepad.

```bat
node -e "for (const key of ['JWT_SECRET','RESET_CODE_SECRET']) console.log(key+'='+require('node:crypto').randomBytes(32).toString('hex'))"
notepad backend\.env
```

1. Replace the first line with `DATABASE_URL=postgresql://recipedia_user:YOUR_PASSWORD@localhost:5432/recipedia`. Replace `YOUR_PASSWORD` with the database password from step 3 above.
2. Replace the entire `JWT_SECRET=` and `RESET_CODE_SECRET=` lines with their matching lines from Command Prompt.
3. Save with **Ctrl+S**. Keep `backend/.env` private. Leave the other settings unchanged.

Run these lines to check PostgreSQL, create the tables, and generate Prisma Client.

```bat
npm run db
cd backend
npx prisma migrate deploy
npx prisma generate
cd ..
```

### How to run Recipedia

Open two Command Prompt windows in the project folder. Keep both open while using the app.

**Window 1** — Run `npm run backend`. Wait for **PostgreSQL is ready** and **Recipedia API listening on port 3000**. Prisma Studio opens separately to show the database tables.

**Window 2** — Run `npm start`. When the QR code appears, press **W** to open Recipedia in your browser.

To stop, press **Ctrl+C** in each window. Next time, repeat only these two commands.

### Use a phone or emulator

In the project folder, run `notepad .env.local`. Set the first line for your device and save.

| Device | Setting |
| --- | --- |
| Same computer | `EXPO_PUBLIC_API_URL=http://localhost:3000` |
| Android Studio emulator | `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000` |
| Phone | `EXPO_PUBLIC_API_URL=http://192.168.1.25:3000` |

Connect your phone and computer to the same Wi-Fi. Run `ipconfig` and replace `192.168.1.25` with the **IPv4 Address** under Wi-Fi.
Restart Expo with **Ctrl+C** and `npm start`. Scan the QR code in [Expo Go](https://expo.dev/go) on Android or with the iPhone Camera. For a running Android emulator, press **A**.

### Optional password reset emails

Register a desktop app in [Microsoft Entra](https://entra.microsoft.com/) with redirect address `http://localhost` and Microsoft Graph delegated permission `Mail.Send`.
In `backend/.env`, set `MAIL_PROVIDER=outlook`, `OUTLOOK_TENANT_ID`, and `OUTLOOK_CLIENT_ID`. Restart Window 1 and sign in with the sending mailbox.

### Troubleshooting

- **Cannot reach Recipedia** — Check [the server](http://localhost:3000/health) on the computer. If Wi-Fi changed, update `.env.local` and restart Expo.
- **Database connection failed** — Start PostgreSQL in Windows Services. Check the password and port in `backend/.env`, then retry `npm run db`.
- **Seeing tables instead of recipes** — You opened Prisma Studio. Press **W** in Window 2.

## Checks

Run `npm run lint` from the project folder. With a prepared test database, run `npm --prefix backend test`. With the server running, `npm --prefix backend run demo:ownership` shows a blocked edit between accounts. A `404` is expected.

- **Testing** — Windows, Chrome, Expo SDK 58, and React Native 0.88.2. Android and iOS builds were exported. Full phone and camera testing is pending.
- **Limitations** — The app needs a connection to the server. Sign in again after restarting to see saved recipes.

## Manual Test Checklist

- [ ] Select **Get Started → Create an account**. Use a unique email and a password of at least eight characters. Check for six recipes.
- [ ] Add Banana Toast under Breakfast. Check that Home shows seven recipes. Find it by name, change the time, and save.
- [ ] Restart the server and app, sign in again, and check that your changes remain.
- [ ] Log out, create a second account, and confirm that each account has its own collection.
- [ ] Try invalid details, an incorrect password, a search with no matches, and deleting the last recipe.

## AI-use statement

For Phase 1 and Phase 2 of Recipedia, I used ChatGPT to assist with UI/UX design layout, image generation, and guidance on configuring the backend and troubleshooting most of the components section. All final designs, tweaks, and code were reviewed and implemented by me.
