import { NextRequest, NextResponse } from 'next/server';
import { joinGame } from '@/app/actions';
import { productionNotFound } from '@/lib/devOnly';

export async function POST(request: NextRequest) {
  const hidden = productionNotFound();
  if (hidden) return hidden;
  try {
    const body = await request.json();
    const { code, username } = body;

    if (!code || !username) {
      return NextResponse.json(
        { error: 'Missing code or username' },
        { 
          status: 400,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          }
        }
      );
    }

    const result = await joinGame(code, username);
    
    return NextResponse.json(
      { success: true, player: result },
      {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        }
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to join game' },
      { 
        status: 400,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        }
      }
    );
  }
}

export async function OPTIONS() {
  const hidden = productionNotFound();
  if (hidden) return hidden;
  return NextResponse.json(
    {},
    {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    }
  );
}
