# 🛒 Pantry Planner Mobile

A modern, highly modular React Native mobile application designed to simplify household grocery management. Pantry Planner helps users organize items by specific markets and aisles, and manage shopping lists that follow the order of the aisles.

Requirements: [Quest Brief](docs/quest-brief.md).

## ✨ Key Features

- **Item Catalog:** Record items with brand, category, and their location (market and aisle) in each market. Tracking what you have at home is not done yet; it is planned as **pantry-stock** in the [backlog](docs/feature-backlog.md).
- **Dynamic Shopping Lists:** Create, edit, duplicate, and reuse shopping lists. Items are automatically grouped and sorted by your custom market aisles or broad categories.
- **Interactive Shopping Mode:** A step-by-step shopping experience with real-time progress tracking, quantity adjustments in the "Add" window, and dynamic UI color changes based on completion status.
- **Contextual Shortcuts (On-the-fly Creation):** Add new categories, markets, or items without breaking your workflow using nested, context-aware native modals.
- **Data Portability (Backup & Restore):** Export markets, items, categories and shopping lists as a JSON file, to save locally or share via cloud or messaging apps, and import it back. A backup made before categories were included keeps your current categories on import.
- **Smart Tutorial System:** Unobtrusive, dismissible hint banners on every screen to guide users, which can be globally reset from the Settings menu.
- **Custom Design System & Navigation:** Features a theme configuration (`AREA_THEMES`) that dynamically alters component colors based on the app's current context, paired with a custom-built Drawer Navigation.
- **Offline-First:** Fully persistent local data storage, ensuring the app works flawlessly and lightning-fast without an internet connection.

## 🛠 Tech Stack

- **Framework:** React Native with Expo (SDK 58)
- **Language:** TypeScript
- **Styling:** NativeWind (Tailwind CSS for React Native)
- **Navigation:** Expo Router (file-based routing), with its drawer
- **Storage:** React Native Async Storage
- **File Management:** Expo File System & Expo Sharing
- **Security/UUID:** Expo Crypto
- **Notifications:** React Native Toast Message
- **Icons:** Expo Vector Icons (Feather)

## 🏗 Architecture & Engineering Decisions

As a Mid-Level Front-End Developer, I prioritized maintainability, clean code, scalability, and UX in this project:

- **Component Separation:** Heavy screens and complex Modals were decoupled into independent, reusable functional components (e.g., `MultiSelectModal`, `ItemLocationCard`) to prevent unnecessary re-renders and keep files focused on a single responsibility.
- **Centralized Styling Logic:** Instead of hardcoding Tailwind classes across multiple screens, the app uses unified UI components (`<Button />`, `<MessageBar />`) that pick their colors from an `AREA_THEMES` constant (today defined in three places).
- **Optimized Data Seeding & Bulk Inserts:** Implemented a robust bulk-insert mechanism to instantly hydrate the local database with hundreds of pre-configured items, preventing UI freezes and relational ID duplication.
- **UX-Focused Data Handling:** Services automatically handle data sorting (e.g., alphabetical ordering and natural number sorting for aisles) before it hits the UI layer, ensuring dropdowns and lists are always intuitive.
- **Advanced Z-Index & Native Modal Handling:** Solved native overlapping issues by using isolated instances of notification components (`Toast`) inside native Modals to guarantee visibility, and properly implemented `useSafeAreaInsets` for edge-to-edge compatibility across modern devices.

## 🚀 Getting Started

Prerequisites: Node.js 22.13 or later, npm, and an Android device or emulator.

1. **Clone the repository:**

   ```sh
   git clone https://github.com/renangirardi/pantry-planner-mobile.git
   cd pantry-planner-mobile
   ```

2. **Install dependencies** (this also installs the git hooks):

   ```sh
   npm install
   ```

3. **Start the Expo development server:**

   ```sh
   npm start
   ```

4. **Run on your device:** scan the QR code with an **Expo Go** app that supports Expo SDK 58.

The Expo Go of the Play Store may not support SDK 58 yet, and then it cannot open the project.
Until it does, install the app itself: `npm run build:android` builds an APK with EAS Build (it
needs an Expo account with access to the project). The APK has no live reload.

The app needs no environment variable. Variable names are listed in [.env.example](.env.example).

## 🧪 Available Scripts

| Command | What it does |
|---|---|
| `npm start` | Development server |
| `npm run android` | Development server, opened on Android |
| `npm run lint` | ESLint and Prettier check |
| `npm run format` | Fixes lint and formatting, rewriting files |
| `npm run type-check` | TypeScript check |
| `npm run lint:deps` | Module boundaries |
| `npm test` | Tests |
| `npm run test:coverage` | Tests with coverage |
| `npm run check:docs` | Guild checks on the documents |
| `npm run export:android` | Android JavaScript bundle (not an installable app) |
| `npm run check:ci` | The checks CI runs that work locally; stops at the first failure |

## 📦 Deployment

Not published yet. Builds are made by hand with EAS Build (`eas.json`); there is no preview build
per pull request. Publishing is planned as **play-store-release**.

## 📐 Architecture Notes

See [architecture](docs/architecture.md) and the [codemap](docs/codemap.md).

## ♿ Accessibility

See [accessibility](docs/accessibility.md).

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
