export const readApiError = async (response: Response, fallback: string) => {
  const text = await response.text();
  if (!text) return fallback;

  try {
    const parsed = JSON.parse(text) as { error?: string; message?: string };
    return parsed.error || parsed.message || fallback;
  } catch {
    return text || fallback;
  }
};

export const readJson = async <T>(response: Response, fallback: string): Promise<T> => {
  if (!response.ok) throw new Error(await readApiError(response, fallback));
  return response.json() as Promise<T>;
};
