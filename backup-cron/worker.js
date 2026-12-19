async function runBackup(env) {
  try {
    const response = await fetch(env.BACKUP_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${env.BACKUP_CRON_SECRET}` },
    });
    const body = await response.text();
    console.log("umpt scheduled backup:", response.status, body);
    return new Response(`status ${response.status}: ${body}`, { status: response.status });
  } catch (error) {
    console.error("umpt scheduled backup failed:", error);
    return new Response(`error: ${error instanceof Error ? error.message : error}`, { status: 500 });
  }
}

export default {
  // Cron trigger: POSTs to the app, which decides whether a backup is due.
  scheduled(event, env, ctx) {
    ctx.waitUntil(runBackup(env));
  },
  // HTTP trigger for manual testing of the cron path (same bearer auth).
  fetch(request, env) {
    if (request.headers.get("authorization") !== `Bearer ${env.BACKUP_CRON_SECRET}`) {
      return new Response("unauthorized", { status: 401 });
    }
    return runBackup(env);
  },
};
