import "./globals.css";

import type { Metadata } from "next";
import { Geist_Mono, Hanken_Grotesk, Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";


const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "IUH - Kỹ sư tài năng",
  description:
    "Hệ thống Quản lý Chương trình Kỹ sư Tài năng là một ứng dụng web hỗ trợ nhà trường quản lý các chương trình đào tạo nâng cao, tiếp nhận và xét duyệt hồ sơ đăng ký của sinh viên theo bộ tiêu chí đánh giá, giúp tối ưu hóa quy trình tuyển chọn, quản lý và theo dõi chương trình.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${hanken.variable} ${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster closeButton position="top-right" richColors visibleToasts={4} />
      </body>

    </html>
  );
}
