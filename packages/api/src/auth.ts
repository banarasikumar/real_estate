import { supabase } from './client';
import type { Profile, UserRole } from './database.types';

export interface UpdateUserProfileInput {
  full_name?: string | null;
  phone_number?: string | null;
  avatar_url?: string | null;
}

export const signInWithEmail = async (email: string, password?: string) => {
  return await supabase.auth.signInWithPassword({ email, password: password || '' });
};

export const signUpWithEmail = async (email: string, password?: string) => {
  return await supabase.auth.signUp({ email, password: password || '' });
};

export const signOut = async () => {
  return await supabase.auth.signOut();
};

export const getSession = async () => {
  return await supabase.auth.getSession();
};

/**
 * Fetches a user's public profile record from `public.profiles`.
 */
export const getUserProfile = async (userId: string): Promise<Profile | null> => {
  if (!userId) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error(`Error fetching profile (${userId}):`, error);
      return null;
    }
    return (data as Profile) || null;
  } catch (err) {
    console.error(`Unexpected error fetching profile (${userId}):`, err);
    return null;
  }
};

/**
 * Updates editable identity fields on `public.profiles` and best-effort syncs auth user metadata.
 */
export const updateUserProfile = async (
  userId: string,
  updates: UpdateUserProfileInput
): Promise<{ success: boolean; data?: Profile | null; error?: any }> => {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  try {
    const payload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    const authMeta: Record<string, any> = {};

    if (updates.full_name !== undefined) {
      const normalizedName = updates.full_name === null ? null : updates.full_name.trim() || null;
      payload.full_name = normalizedName;
      authMeta.full_name = normalizedName;
    }
    if (updates.phone_number !== undefined) {
      payload.phone_number =
        updates.phone_number === null ? null : updates.phone_number.trim() || null;
    }
    if (updates.avatar_url !== undefined) {
      payload.avatar_url = updates.avatar_url;
      authMeta.avatar_url = updates.avatar_url;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('*')
      .maybeSingle();

    if (error) {
      console.error(`Error updating profile (${userId}):`, error);
      return { success: false, error };
    }

    if (Object.keys(authMeta).length > 0) {
      try {
        await supabase.auth.updateUser({ data: authMeta });
      } catch {
        // Non-fatal: public.profiles already holds the canonical record
      }
    }

    return { success: true, data: (data as Profile) || null };
  } catch (err) {
    console.error(`Unexpected error updating profile (${userId}):`, err);
    return { success: false, error: err };
  }
};

/**
 * Sends a password reset email via Supabase Auth.
 */
export const requestPasswordReset = async (
  email: string
): Promise<{ success: boolean; error?: any }> => {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return { success: false, error: 'A valid email address is required.' };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
    if (error) {
      return { success: false, error };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err };
  }
};

export const getAllProfiles = async () => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching profiles:', error);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error('Unexpected error fetching profiles:', err);
    return [];
  }
};

export const updateUserRole = async (userId: string, newRole: UserRole) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error(`Error updating role for user (${userId}):`, error);
      return { success: false, error };
    }
    return { success: true, data };
  } catch (err) {
    console.error(`Unexpected error updating role for user (${userId}):`, err);
    return { success: false, error: err };
  }
};
