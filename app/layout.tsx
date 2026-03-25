import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '1099Tracker — Contractor Payment & 1099-NEC Generator',
  description: 'Track contractor payments, monitor the $600 threshold, and generate 1099-NEC forms at year end.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}<div style={{textAlign:"center",padding:"16px",fontSize:"12px"}}><a href="https://landlordsuite.vercel.app" style={{color:"#9ca3af",textDecoration:"none"}}>Part of <span style={{fontWeight:600,color:"#94a3b8"}}>LandlordSuite</span></a></div></body>
    </html>
  );
}
