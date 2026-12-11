const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5001'
).replace(/\/+$/, '');

// Deletes the profile and the progress of the signed-in user (answer 204).
// The account itself is deleted separately, by the auth service.
export async function deleteAccountData(token: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/account`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error(`Could not delete the account data (${response.status})`);
  }
}
