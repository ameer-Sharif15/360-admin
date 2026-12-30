import { NextRequest, NextResponse } from 'next/server';

const rawBaseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  'https://api.360degreeglobalestate.org';
const API_BASE_URL =
  rawBaseUrl.includes('three60-backend-l6nc.onrender.com') ||
  rawBaseUrl.includes('three60-backend-a17m.onrender.com') ||
  rawBaseUrl.includes('three60-backend-4sv4.onrender.com')
    ? 'https://api.360degreeglobalestate.org'
    : rawBaseUrl;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, displayName, email, phone, password, role, supportType, location } = body;
    const authHeader = request.headers.get('authorization') || '';

    if (!username || !displayName || !email || !password) {
      return NextResponse.json(
        { error: 'Username, Display Name, Email, and Password are required' },
        { status: 400 }
      );
    }

    if (role === 'support' && !supportType) {
      return NextResponse.json(
        { error: 'Support Type is required for support users' },
        { status: 400 }
      );
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authHeader) headers['Authorization'] = authHeader;

    // Call Express register endpoint (forwards admin JWT so role & supportType are persisted)
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        username,
        name: displayName,
        displayName,
        email,
        phone: phone ? String(phone).trim() : '',
        password,
        role: role || 'user',
        supportType: role === 'support' ? supportType : undefined,
        location: location || '',
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data.message || 'Failed to create user' },
        { status: response.status }
      );
    }

    // Belt-and-suspenders: if backend didn't apply requested role/supportType yet, update profile with admin JWT
    const desiredRole = String(role || 'user').toLowerCase().trim();
    const needsProfileUpdate =
      data?._id &&
      authHeader &&
      (data.role !== desiredRole || (desiredRole === 'support' && supportType && data.supportType !== supportType));

    let finalUser = data;
    if (needsProfileUpdate) {
      const patchRes = await fetch(`${API_BASE_URL}/api/users/${data._id}/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          displayName,
          role: desiredRole,
          ...(desiredRole === 'support' && supportType ? { supportType } : {}),
          ...(location ? { location } : {}),
        }),
      });
      if (patchRes.ok) {
        finalUser = await patchRes.json();
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        ...finalUser,
        $id: finalUser._id || data._id,
      },
      accountId: finalUser._id || data._id,
    });
  } catch (error: any) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: error.message || 'Failed to create user' }, { status: 500 });
  }
}
