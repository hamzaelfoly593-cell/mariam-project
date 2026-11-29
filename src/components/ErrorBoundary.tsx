import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F8F9FA] text-[#09090B] flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full bg-white border border-zinc-200 rounded-2xl p-8 space-y-4">
            <h2 className="text-xl font-bold text-zinc-950">تعذّر تحميل هذه الواجهة</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              واجه النظام خطأً تقنياً أثناء الاتصال بقاعدة البيانات أو معالجة الطلب. يمكنك إعادة المحاولة لتحديث الحالة.
            </p>
            <div className="text-xs font-mono bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-zinc-700 break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-medium bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
