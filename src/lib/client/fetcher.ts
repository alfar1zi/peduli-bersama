export async function fetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("FETCH_FAILED");
  return (await response.json()) as T;
}

export interface MeResponse {
  user: { id: string; displayName: string; locale: string; position: string | null };
  communities: { id: string; role: string; status: string; name: string }[];
}

export interface MemberNeedCard {
  id: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  urgency: string;
  ageBucket: "JUST_NOW" | "HOURS" | "DAYS";
  ageValue: number;
  handoverMode: string;
  state: string;
}
