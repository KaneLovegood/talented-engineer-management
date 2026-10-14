'use client';

interface BuilderTitleCardProps {
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  isMandatory: boolean;
  setIsMandatory: (m: boolean) => void;
}

export function BuilderTitleCard({
  description,
  isMandatory,
  name,
  setDescription,
  setIsMandatory,
  setName,
}: BuilderTitleCardProps) {
  return (
    <div className="border-line rounded-xl border bg-white p-6 shadow-2xs">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nhập tên tiêu chí"
        className="border-line text-accent focus:border-accent w-full border-b pb-2 text-xl font-bold tracking-tight transition outline-none placeholder:text-slate-400"
      />
      <textarea
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Mô tả tiêu chí hoặc hướng dẫn nộp minh chứng cho sinh viên..."
        className="focus:border-accent mt-3 w-full resize-y rounded-md border border-transparent bg-transparent py-1 text-xs leading-relaxed text-slate-600 transition outline-none placeholder:text-slate-400 hover:border-slate-200 focus:bg-slate-50 focus:p-2 focus:text-slate-900"
      />
      <div className="border-line mt-4 flex items-center justify-between border-t pt-3">
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-slate-800">Bắt buộc nộp tiêu chí này</span>
          <span className="text-[11px] text-slate-500">
            Sinh viên bắt buộc phải kê khai và hoàn thành tiêu chí này trong hồ sơ
          </span>
        </div>
        <label className="flex cursor-pointer items-center gap-2 select-none">
          <span className="text-xs font-medium text-slate-600">Bắt buộc</span>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(isMandatory)}
            onClick={() => setIsMandatory?.(!isMandatory)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
              isMandatory ? 'bg-accent' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none mt-0.5 inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                isMandatory ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </label>
      </div>
    </div>
  );
}
