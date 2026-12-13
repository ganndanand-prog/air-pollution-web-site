import React from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Тодорхойгүй алдаа гарлаа.';
    let parsedError = raw;
    let isPerm = raw.toLowerCase().includes('permission') || raw.includes('PERMISSION_DENIED');

    try {
      const json = JSON.parse(raw);
      if (json && typeof json.error === 'string') {
        parsedError = json.error;
        isPerm =
          isPerm ||
          json.error.toLowerCase().includes('permission') ||
          json.error.toLowerCase().includes('insufficient');
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      errorMessage: parsedError,
      isPermissionError: isPerm,
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', isPermissionError: false });
  };

  handleSignOutAndReset = async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore sign out error
    }
    this.handleReset();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-sky-mid flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-4">
            <h1 className="text-[18px] font-semibold text-light-on-surface">
              {this.state.isPermissionError
                ? 'Админ эрх хүрэлцэхгүй байна'
                : 'Системийн алдаа гарлаа'}
            </h1>
            <p className="text-[14px] text-light-on-surface-variant leading-relaxed">
              {this.state.isPermissionError
                ? 'Таны нэвтэрсэн бүртгэл Firestore админ эрхгүй байна. Админ эрхтэй имэйлээр дахин нэвтэрнэ үү.'
                : this.state.errorMessage}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {this.state.isPermissionError ? (
                <button
                  type="button"
                  onClick={this.handleSignOutAndReset}
                  className="px-4 py-2 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  Өөр бүртгэлээр нэвтрэх
                </button>
              ) : (
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="px-4 py-2 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  Дахин оролдох
                </button>
              )}
              <a
                href="#/"
                onClick={this.handleReset}
                className="px-4 py-2 rounded-xl border border-light-outline-variant text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
              >
                Нүүр хуудас руу буцах
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
