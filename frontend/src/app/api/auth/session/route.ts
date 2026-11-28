import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { API_BASE } from '@/lib/api';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('medichannel_token')?.value;

  if (!token) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }
    const user = await res.json();
    return NextResponse.json({ authenticated: true, user, token });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}

