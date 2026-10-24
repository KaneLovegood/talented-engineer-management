'use client';

import React from 'react';

import type { AppendixDialogModel } from '../hooks/use-appendix-dialog';

interface AppendixPreviewTabProps {
  vm: AppendixDialogModel;
}

export function AppendixPreviewTab({ vm }: AppendixPreviewTabProps) {
  const {
    currentClass,
    decisionDate,
    decisionMonth,
    decisionNo,
    decisionYear,
    facultyName,
    isLandscape,
    pagedStudents,
    printContainerRef,
    signDay,
    signMonth,
    signYear,
    signerName,
    signerTitle,
  } = vm;

  return (
    <div className="appendix-scroll-container flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-8 print:h-auto print:overflow-visible print:bg-white print:p-0">
      <div
        ref={printContainerRef}
        className="appendix-print-root mx-auto flex flex-col items-center gap-8 print:m-0 print:block print:gap-0 print:p-0"
      >
        {pagedStudents.map((pageRows, pageIdx) => (
          <article
            key={`page-${pageIdx}`}
            className="appendix-page-sheet relative bg-white text-black shadow-xl print:m-0 print:border-none print:shadow-none"
            style={{
              boxSizing: 'border-box',
              fontFamily: '"Times New Roman", Times, serif',
              minHeight: isLandscape ? '210mm' : '297mm',
              padding: isLandscape ? '12mm 16mm' : '16mm 14mm',
              width: isLandscape ? '297mm' : '210mm',
            }}
          >
            {/* Top Header - Appendix Info (Hiển thị trang đầu hoặc trang tiếp theo) */}
            {pageIdx === 0 ? (
              <>
                {/* Tiêu đề Phụ lục & Quyết định (Căn giữa góc trên) */}
                <div className="mb-3 text-center leading-snug">
                  <div className="text-[13pt] font-bold tracking-wider uppercase">PHỤ LỤC 2</div>
                  <div className="text-[10.5pt] text-slate-800 italic">
                    (Kèm theo Quyết định số {decisionNo || '......../QĐ-ĐHCN'} ngày{' '}
                    {decisionDate || '......'} tháng {decisionMonth || '......'} năm{' '}
                    {decisionYear || '.........'}
                    <br />
                    của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)
                  </div>
                </div>

                {/* Hai cột cơ quan ban hành và Quốc hiệu */}
                <div className="mb-4 grid grid-cols-12 items-start gap-4 text-center leading-tight">
                  <div className="col-span-6 flex flex-col items-center">
                    <div className="text-[10.5pt] font-normal uppercase">
                      TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP
                    </div>
                    <div className="text-[10.5pt] font-bold uppercase">THÀNH PHỐ HỒ CHÍ MINH</div>
                    <div className="mt-1 text-[10.5pt] font-bold uppercase">
                      {facultyName || 'KHOA CÔNG NGHỆ THÔNG TIN'}
                    </div>
                    <div className="mt-1 h-[1px] w-24 bg-black" />
                  </div>

                  <div className="col-span-6 flex flex-col items-center">
                    <div className="text-[10.5pt] font-bold uppercase">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </div>
                    <div className="mt-0.5 text-[11pt] font-bold">Độc lập - Tự do - Hạnh phúc</div>
                    <div className="mt-1 h-[1px] w-36 bg-black" />
                  </div>
                </div>

                {/* Tiêu đề danh sách */}
                <div className="mb-4 space-y-1 text-center">
                  <h1 className="text-[13.5pt] font-bold tracking-tight uppercase">
                    DANH SÁCH SINH VIÊN TRÚNG TUYỂN
                  </h1>
                  <h2 className="text-[13pt] font-bold tracking-tight uppercase">
                    CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG
                  </h2>
                </div>
              </>
            ) : (
              <div className="mb-4 flex items-center justify-between border-b border-black pb-2 text-[10pt] italic">
                <span>
                  PHỤ LỤC 2 — Danh sách sinh viên trúng tuyển (
                  {currentClass.name || currentClass.code})
                </span>
                <span>
                  (Trang {pageIdx + 1}/{pagedStudents.length})
                </span>
              </div>
            )}

            {/* Bảng danh sách 10 cột theo chuẩn ảnh mẫu */}
            <table
              className="w-full border-collapse text-black"
              style={{
                border: '1px solid black',
                fontSize: isLandscape ? '9.5pt' : '8pt',
                lineHeight: '1.25',
                overflowWrap: 'break-word',
                tableLayout: 'fixed',
                wordBreak: 'break-word',
              }}
            >
              <thead>
                <tr className="text-center font-bold">
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '4%' }}>
                    Stt
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '9%' }}>
                    MSSV
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 4px', width: '16%' }}>
                    Họ và tên
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '11%' }}>
                    Lớp
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 4px', width: '15%' }}>
                    Ngành/
                    <br />
                    Chuyên ngành
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '8%' }}>
                    Kết quả
                    <br />
                    học tập
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '9%' }}>
                    Chứng chỉ
                    <br />
                    ngoại ngữ
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '9%' }}>
                    Kết quả
                    <br />
                    rèn luyện
                    <br />
                    sinh viên
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 3px', width: '12%' }}>
                    Thành tích
                    <br />
                    học thuật,
                    <br />
                    nghiên cứu
                  </th>
                  <th style={{ border: '1px solid black', padding: '5px 2px', width: '7%' }}>
                    Ghi
                    <br />
                    chú
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td
                      className="text-center font-medium"
                      style={{ border: '1px solid black', padding: '5px 2px' }}
                    >
                      {row.stt}
                    </td>
                    <td
                      className="text-center font-mono"
                      style={{ border: '1px solid black', padding: '5px 2px' }}
                    >
                      {row.studentCode}
                    </td>
                    <td
                      className="font-bold"
                      style={{
                        border: '1px solid black',
                        overflowWrap: 'break-word',
                        padding: '5px 4px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {row.name}
                    </td>
                    <td
                      className="text-center font-mono"
                      style={{
                        border: '1px solid black',
                        fontSize: isLandscape ? '9pt' : '7.5pt',
                        overflow: 'hidden',
                        padding: '5px 2px',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={row.className}
                    >
                      {row.className}
                    </td>
                    <td
                      style={{
                        border: '1px solid black',
                        overflowWrap: 'break-word',
                        padding: '5px 4px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {row.major}
                    </td>
                    <td
                      className="text-center"
                      style={{ border: '1px solid black', padding: '5px 2px' }}
                    >
                      {row.academicScore || ''}
                    </td>
                    <td
                      className="text-center"
                      style={{ border: '1px solid black', padding: '5px 2px' }}
                    >
                      {row.languageCert || ''}
                    </td>
                    <td
                      className="text-center"
                      style={{ border: '1px solid black', padding: '5px 2px' }}
                    >
                      {row.conductScore || ''}
                    </td>
                    <td
                      style={{
                        border: '1px solid black',
                        overflowWrap: 'break-word',
                        padding: '5px 3px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {row.researchAchievements || ''}
                    </td>
                    <td
                      className="text-center"
                      style={{ border: '1px solid black', padding: '5px 2px' }}
                    >
                      {row.note || ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Chân trang ký tên (Chỉ hiển thị ở trang cuối cùng) */}
            {pageIdx === pagedStudents.length - 1 && (
              <div className="mt-6 flex justify-end text-black">
                <div className="w-80 text-center leading-normal">
                  <div className="text-[10.5pt] italic">
                    Thành phố Hồ Chí Minh, ngày {signDay || '......'} tháng {signMonth || '......'}{' '}
                    năm {signYear || '.........'}
                  </div>
                  <div className="mt-1 text-[11pt] font-bold uppercase">
                    {signerTitle || 'Trưởng khoa'}
                  </div>
                  <div className="mt-0.5 text-[9.5pt] text-slate-700 italic">
                    (Ký và ghi rõ họ tên)
                  </div>
                  <div className="h-16" />
                  {signerName ? (
                    <div className="text-[11pt] font-bold uppercase">{signerName}</div>
                  ) : (
                    <div className="text-[10.5pt] text-transparent">Ký tên</div>
                  )}
                </div>
              </div>
            )}

            {/* Số trang góc dưới */}
            {pagedStudents.length > 1 && (
              <div className="absolute right-8 bottom-3 text-[9pt] text-slate-500 italic">
                Trang {pageIdx + 1}/{pagedStudents.length}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
