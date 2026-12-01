import { httpClient } from './httpClient';
import { config } from '../config/environment.js';

export const API_BASE = config.apiBaseUrl;
export const apiFetch = httpClient;
export default httpClient;
