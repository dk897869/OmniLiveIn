import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import authReducer from './authSlice';
import chatReducer from './chatSlice';
import { omniApi } from './api';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    chat: chatReducer,
    [omniApi.reducerPath]: omniApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(omniApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
