import { supabase } from './client';
import type { SavedCollection, SavedCollectionWithItems } from './database.types';

function isMissingCollectionTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /does not exist|schema cache/i.test(msg)
  );
}

export interface CollectionsListResult {
  collections: SavedCollectionWithItems[];
  tableUnavailable?: boolean;
  error?: any;
}

export interface CollectionMutationResult {
  success: boolean;
  data?: SavedCollectionWithItems | null;
  tableUnavailable?: boolean;
  error?: any;
}

/**
 * Fetches all saved collections and their property IDs for a user.
 * Gracefully flags `tableUnavailable` if migration 000017 has not been pushed yet.
 */
export const getUserCollectionsWithItems = async (
  userId: string
): Promise<CollectionsListResult> => {
  if (!userId) {
    return { collections: [] };
  }

  try {
    const { data: cols, error: colsErr } = await supabase
      .from('saved_collections')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (colsErr) {
      if (isMissingCollectionTableError(colsErr)) {
        return { collections: [], tableUnavailable: true };
      }
      return { collections: [], error: colsErr };
    }

    const { data: items, error: itemsErr } = await supabase
      .from('saved_collection_items')
      .select('collection_id, property_id')
      .eq('user_id', userId);

    if (itemsErr) {
      if (isMissingCollectionTableError(itemsErr)) {
        return { collections: [], tableUnavailable: true };
      }
      return { collections: [], error: itemsErr };
    }

    const propsByCol = new Map<string, string[]>();
    for (const row of items || []) {
      const colId = String((row as any).collection_id || '');
      const propId = String((row as any).property_id || '');
      if (!colId || !propId) continue;
      const list = propsByCol.get(colId) || [];
      if (!list.includes(propId)) list.push(propId);
      propsByCol.set(colId, list);
    }

    const hydrated: SavedCollectionWithItems[] = (cols || []).map((c: any) => ({
      ...(c as SavedCollection),
      property_ids: propsByCol.get(String(c.id)) || [],
    }));

    return { collections: hydrated };
  } catch (err) {
    return { collections: [], error: err };
  }
};

export const createSavedCollection = async (
  userId: string,
  name: string,
  accentColor?: string | null
): Promise<CollectionMutationResult> => {
  const trimmed = (name || '').trim();
  if (!userId || !trimmed) {
    return { success: false, error: 'User ID and collection name are required' };
  }

  try {
    const { data, error } = await supabase
      .from('saved_collections')
      .insert([
        {
          user_id: userId,
          name: trimmed,
          accent_color: accentColor ?? null,
        },
      ])
      .select('*')
      .single();

    if (error) {
      if (isMissingCollectionTableError(error)) {
        return { success: false, tableUnavailable: true, error };
      }
      return { success: false, error };
    }

    return {
      success: true,
      data: {
        ...(data as SavedCollection),
        property_ids: [],
      },
    };
  } catch (err) {
    return { success: false, error: err };
  }
};

export const renameSavedCollection = async (
  collectionId: string,
  userId: string,
  name: string
): Promise<{ success: boolean; tableUnavailable?: boolean; error?: any }> => {
  const trimmed = (name || '').trim();
  if (!collectionId || !userId || !trimmed) {
    return { success: false, error: 'Collection ID, user ID, and name are required' };
  }

  try {
    const { error } = await supabase
      .from('saved_collections')
      .update({ name: trimmed, updated_at: new Date().toISOString() })
      .eq('id', collectionId)
      .eq('user_id', userId);

    if (error) {
      if (isMissingCollectionTableError(error)) {
        return { success: false, tableUnavailable: true, error };
      }
      return { success: false, error };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err };
  }
};

export const deleteSavedCollection = async (
  collectionId: string,
  userId: string
): Promise<{ success: boolean; tableUnavailable?: boolean; error?: any }> => {
  if (!collectionId || !userId) {
    return { success: false, error: 'Collection ID and user ID are required' };
  }

  try {
    const { error } = await supabase
      .from('saved_collections')
      .delete()
      .eq('id', collectionId)
      .eq('user_id', userId);

    if (error) {
      if (isMissingCollectionTableError(error)) {
        return { success: false, tableUnavailable: true, error };
      }
      return { success: false, error };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err };
  }
};

/**
 * Sets exact membership for `propertyId` across the user's cloud collections.
 */
export const setPropertyCollections = async (
  userId: string,
  propertyId: string,
  collectionIds: string[]
): Promise<{ success: boolean; tableUnavailable?: boolean; error?: any }> => {
  if (!userId || !propertyId) {
    return { success: false, error: 'User ID and property ID are required' };
  }

  try {
    const { error: delErr } = await supabase
      .from('saved_collection_items')
      .delete()
      .eq('user_id', userId)
      .eq('property_id', String(propertyId));

    if (delErr) {
      if (isMissingCollectionTableError(delErr)) {
        return { success: false, tableUnavailable: true, error: delErr };
      }
      return { success: false, error: delErr };
    }

    const remoteCollectionIds = collectionIds.filter(
      (id) => id && !id.startsWith('local_col_')
    );

    if (remoteCollectionIds.length > 0) {
      const rows = remoteCollectionIds.map((collectionId) => ({
        collection_id: collectionId,
        user_id: userId,
        property_id: String(propertyId),
      }));

      const { error: insErr } = await supabase
        .from('saved_collection_items')
        .insert(rows);

      if (insErr) {
        if (isMissingCollectionTableError(insErr)) {
          return { success: false, tableUnavailable: true, error: insErr };
        }
        return { success: false, error: insErr };
      }
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err };
  }
};
