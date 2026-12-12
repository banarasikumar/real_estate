export * from './client';
import { supabase } from './client';

export const getProperties = async () => {
  const { data, error } = await supabase.from('properties').select('*');
  if (error) {
    console.error('Error fetching properties:', error);
    throw error;
  }
  return data;
};

export * from './database.types';
export * from './auth';
export * from './authLanguage';
export * from './AuthProvider';
export * from './properties';
export * from './storage';
export * from './enquiries';
export * from './chat';
export * from './chatStore';
export * from './useChatStore';
export * from './fastDateFormat';
export * from './textFormatting';
export * from './notifications';
export * from './saved_searches';
export * from './collections';
export * from './regions';
export * from './analytics';
export * from './demoProperties';
export * from './recommendations';
