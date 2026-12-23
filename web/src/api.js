export async function api(path, options = {}) {
  const response = await fetch("/api/" + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(data.error || "요청을 처리하지 못했어요."), {
      status: response.status,
    });
  }
  return data;
}
