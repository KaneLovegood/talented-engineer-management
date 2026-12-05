# KSTN IUH Mobile Shell (Capacitor Android & iOS)

Ứng dụng di động đa nền tảng cho **Hệ thống Quản lý Chương trình Kỹ sư Tài năng (IUH)** sử dụng **Capacitor 7** bao bọc giao diện Next.js responsive (`https://kstn.fit.iuh.edu.vn`) cùng bridge native tối ưu bảo mật và hiệu năng.

## Kiến trúc bảo mật & hiệu năng

- **Remote Production Origin (`https://kstn.fit.iuh.edu.vn`) + Direct Auth Entry (`appStartPath: '/login'`)**: ứng dụng di động bỏ qua Landing Page (`/`) của bản web để mở thẳng màn hình đăng nhập (`/login`, hoặc tự chuyển vào `/dashboard` khi đã có phiên đăng nhập), đồng thời giữ nguyên xác thực `HttpOnly` cookie, `CsrfGuard`, Cloudflare Turnstile và luồng SSE streaming (AI Assistant, Chat, Notifications) mà không phải hạ cấp CORS/CSP.
- **Khóa điều hướng & HTTPS nghiêm ngặt**:
  - `allowNavigation` chỉ cho phép `kstn.fit.iuh.edu.vn`; link ngoài được chuyển sang trình duyệt hệ thống qua `@capacitor/browser`.
  - Android: `network_security_config.xml` chặn cleartext HTTP trong release, `android:allowBackup="false"`, `MainActivity` tắt `allowFileAccess` / `allowContentAccess` / Mixed Content và kích hoạt R8 minify + shrinkResources.
  - iOS: `Info.plist` khóa ATS (`NSAllowsArbitraryLoads = false`), khai báo đầy đủ `PrivacyInfo.xcprivacy` chuẩn App Store.
- **Offline Fallback Shell (`mobile/www/`)**: tự động dò kết nối qua `@capacitor/network` và hiển thị màn hình thử kết nối lại khi mất mạng.
- **Safe Area & Native UX**: hỗ trợ `viewport-fit=cover`, đồng bộ màu thanh trạng thái theo Light/Dark theme, nút Back phần cứng Android và ẩn Splash Screen mượt sau khi hydrate.

## Lệnh build Android trên Windows/Linux

Yêu cầu **JDK 17 hoặc JDK 21** (máy Windows hiện dùng sẵn JDK 21 LTS; script tự động bỏ qua JDK 24 nếu không tương thích AGP 8) và Android SDK:

```bash
pnpm --dir mobile install
pnpm --dir mobile android:debug
pnpm --dir mobile android:release
```

Sản phẩm sau khi build nằm tại `mobile/dist/`:
- `mobile/dist/kstn-iuh-debug.apk`: Cài trực tiếp lên điện thoại Android để kiểm thử.
- `mobile/dist/kstn-iuh-release-unsigned.apk` (hoặc `kstn-iuh-release.apk` nếu có keystore).
- `mobile/dist/kstn-iuh-release.aab`: Gói Android App Bundle tối ưu hóa R8 để tải lên Google Play Console.

### Kiểm thử với máy chủ local (Android Emulator)

```bash
$env:CAP_SERVER_URL="http://10.0.2.2:4000"
$env:CAP_ALLOW_CLEARTEXT="true"
pnpm --dir mobile android:debug
```

### Ký bản Release Android bằng Keystore

```bash
$env:ANDROID_KEYSTORE_PATH="D:\path\to\release.keystore"
$env:ANDROID_KEYSTORE_PASSWORD="..."
$env:ANDROID_KEY_ALIAS="..."
$env:ANDROID_KEY_PASSWORD="..."
pnpm --dir mobile android:release
```

## Build iOS (`.ipa` / `.xcarchive`)

Apple chỉ cho phép biên dịch binary iOS bằng Xcode trên macOS:

1. **Qua GitHub Actions (khuyến nghị trên Windows):** Mở tab **Actions -> Mobile Build (Android & iOS) -> Run workflow** ([`.github/workflows/mobile-build.yaml`](../.github/workflows/mobile-build.yaml)) để tải về artifact `kstn-iuh-ios-builds` (`kstn-iuh-ios-unsigned.ipa` + `.xcarchive`) và `kstn-iuh-android-builds`.
2. **Trực tiếp trên máy Mac có Xcode & CocoaPods:**

```bash
pnpm --dir mobile install
pnpm --dir mobile exec cap sync ios
xcodebuild -workspace mobile/ios/App/App.xcworkspace -scheme App -configuration Release -destination generic/platform=iOS -archivePath mobile/dist/App.xcarchive archive
```
