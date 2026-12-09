import { NextRequest, NextResponse } from 'next/server';
import { getGame } from '@/app/actions';
import { productionNotFound } from '@/lib/devOnly';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function GET(request: NextRequest) {
  const hidden = productionNotFound();
  if (hidden) return hidden;
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');

    if (!code) {
      return NextResponse.json(
        { error: 'Missing game code' },
        { status: 400, headers: corsHeaders }
      );
    }

    const game = await getGame(code);
    
    return NextResponse.json({ success: true, game }, { headers: corsHeaders });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to get game info' },
      { status: 400, headers: corsHeaders }
    );
  }
}

export async function OPTIONS() {
  const hidden = productionNotFound();
  if (hidden) return hidden;
  return NextResponse.json({}, { headers: corsHeaders });
}
