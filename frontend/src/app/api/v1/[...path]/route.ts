import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const BACKEND_INTERNAL_URL =
  process.env.INTERNAL_API_URL || "http://concurso-backend:8000/api/v1";

async function proxyRequest(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const path = (params.path || []).join("/");
  const url = new URL(request.url);
  const targetUrl = `${BACKEND_INTERNAL_URL}/${path}${url.search}`;

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "host" && key.toLowerCase() !== "content-length") {
      forwardHeaders.set(key, value);
    }
  });

  const body =
    request.method !== "GET" && request.method !== "HEAD"
      ? await request.arrayBuffer()
      : undefined;

  try {
    const backendResponse = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body,
      // @ts-ignore
      duplex: "half",
    });

    const responseHeaders = new Headers();
    backendResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "content-encoding") {
        responseHeaders.set(key, value);
      }
    });

    // HTTP 204 (No Content) e 304 não aceitam body no construtor de NextResponse
    if (backendResponse.status === 204 || backendResponse.status === 304) {
      return new NextResponse(null, {
        status: backendResponse.status,
        headers: responseHeaders,
      });
    }

    const responseData = await backendResponse.arrayBuffer();

    return new NextResponse(responseData, {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error(`[API Proxy Error] ${targetUrl}:`, error);
    return NextResponse.json(
      { detail: "Serviço temporariamente indisponível. Tente novamente em instantes." },
      { status: 502 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
export const PATCH = proxyRequest;
export const HEAD = proxyRequest;
export const OPTIONS = proxyRequest;
