// Any /api/* path that is not one of Divy Darshan's own endpoints (app/api/v1).
// The reference pages' JavaScript still calls the old backend's paths (login,
// booking, coupons…); those now get this answer instead of reaching another server.

function handler(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return params.then(({ path }) => {
    if (path[0] === "v1") {
      return Response.json({ error: { code: "not_found", message: "No such endpoint." } }, { status: 404 });
    }
    return Response.json(
      {
        error: { code: "not_available", message: "This feature is not available yet." },
        message: "This feature is not available yet.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
