// SPDX-License-Identifier: GPL-2.0-only
// SPDX-FileCopyrightText: © 2025 Siemens AG
// SPDX-FileContributor: Sourav Bhowmik <sourav.bhowmik@siemens.com>
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>

import axios from 'axios';
import { GetToken } from '../contexts/AuthContext.jsx';
import isApiAuthenticated from '../utils/authSettings';

/**
 * Build an API URL with encoded query parameters, skipping nullish values.
 * @param {string} path - Endpoint path relative to VITE_BASE_URL.
 * @param {Record<string, unknown>} [query={}] - Query parameters map.
 * @returns {string} Formatted URL with optional query string.
 */
const buildUrl = (path, query = {}) => {
	const searchParams = new URLSearchParams();
	Object.entries(query).forEach(([key, value]) => {
		if (value !== undefined && value !== null) {
			searchParams.append(key, String(value));
		}
	});
	const queryString = searchParams.toString();
	const baseUrl = `${import.meta.env.VITE_BASE_URL}/${path}`;
	return queryString ? `${baseUrl}?${queryString}` : baseUrl;
};

export const fetchLicenses = async ({
	page = 1,
	limit = 10,
	params = {},
	sortField,
	sortOrder,
	search,
} = {}) => {
	const url = buildUrl('licenses', {
		active: true,
		page,
		limit,
		...(sortField ? { sort_by: sortField } : {}),
		...(sortOrder ? { order_by: sortOrder } : {}),
		...(params ?? {}),
		...(search ? { search } : {}),
	});
	const headers = {};
	if (isApiAuthenticated('licenses', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const fetchLicensePreviews = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/licenses/preview?active=true`;
	const headers = {};
	if (isApiAuthenticated('licenses/preview', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const fetchObligations = async ({
	page = 1,
	limit = 10,
	params = {},
	sortOrder,
	search,
} = {}) => {
	const url = buildUrl('obligations', {
		active: true,
		page,
		limit,
		...(sortOrder ? { order_by: sortOrder } : {}),
		...(params ?? {}),
		...(search ? { search } : {}),
	});
	const headers = {};
	if (isApiAuthenticated('obligations', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const fetchUsers = async ({
	page = 1,
	limit = 10,
	params = {},
} = {}) => {
	const url = buildUrl('users', {
		active: true,
		page,
		limit,
		...(params ?? {}),
	});
	const headers = {};
	if (isApiAuthenticated('users', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const fetchAudits = async ({
	page = 1,
	limit = 10,
	params = {},
} = {}) => {
	const url = buildUrl('audits', {
		page,
		limit,
		...(params ?? {}),
	});
	const headers = {};
	if (isApiAuthenticated('audits', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response?.data?.data ?? [];
};

export const fetchAuditDetails = async ({ auditId } = {}) => {
	if (auditId === undefined || auditId === null || auditId === '') {
		throw new Error('auditId is required');
	}
	const base_url = `${import.meta.env.VITE_BASE_URL}/audits/${encodeURIComponent(auditId)}/changes`;
	const headers = {};
	if (isApiAuthenticated('audits/{audit_id}/changes', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(base_url, {
		headers,
	});
	return response.data;
};

export const postLicense = async ({ licensePayload }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/licenses`;
	const headers = {};
	if (isApiAuthenticated('licenses', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.post(url, licensePayload, {
		headers,
	});
	return response.data;
};

export const postObligation = async ({ obligationPayload }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations`;
	const headers = {};
	if (isApiAuthenticated('obligations', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.post(url, obligationPayload, {
		headers,
	});
	return response.data;
};

export const postUser = async ({ userPayload }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/users`;
	const headers = {};
	if (isApiAuthenticated('users', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.post(url, userPayload, {
		headers,
	});
	return response.data;
};

export const updateLicense = async ({ licensePayload, id }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/licenses/${encodeURIComponent(id)}`;
	const headers = {};
	if (isApiAuthenticated('licenses/{id}', 'patch')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.patch(url, licensePayload, {
		headers,
	});
	return response.data;
};

export const updateObligation = async ({ obligationPayload, id }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/${encodeURIComponent(id)}`;
	const headers = {};
	if (isApiAuthenticated('obligations/{id}', 'patch')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.patch(url, obligationPayload, {
		headers,
	});
	return response.data;
};

export const updateUser = async ({ userPayload, username }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/users/${encodeURIComponent(username)}`;
	const headers = {};
	if (isApiAuthenticated('users/{username}', 'patch')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.patch(url, userPayload, {
		headers,
	});
	return response.data;
};

export const exportLicenses = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/licenses/export`;
	const headers = {};
	if (isApiAuthenticated('licenses/export', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response;
};

export const exportObligations = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/export`;
	const headers = {};
	if (isApiAuthenticated('obligations/export', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response;
};

export const uploadLicenseFile = async file => {
	const formData = new FormData();
	formData.append('file', file);
	const url = `${import.meta.env.VITE_BASE_URL}/licenses/import`;
	const headers = {};
	if (isApiAuthenticated('licenses/import', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	headers['Content-Type'] = 'multipart/form-data';
	const response = await axios.post(url, formData, {
		headers,
	});
	return response.data;
};

export const uploadObligationFile = async file => {
	const formData = new FormData();
	formData.append('file', file);
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/import`;
	const headers = {};
	if (isApiAuthenticated('obligations/import', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	headers['Content-Type'] = 'multipart/form-data';
	const response = await axios.post(url, formData, {
		headers,
	});
	return response.data;
};

export const fetchObligationPreviews = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/preview?active=true`;
	const headers = {};
	if (isApiAuthenticated('obligations/preview', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, { headers });
	return response.data;
};

export const fetchObligationsOfLicense = async ({ id }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligation_maps/license/${encodeURIComponent(id)}`;
	const headers = {};
	if (isApiAuthenticated('obligation_maps/license/{license}', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const updateObligationsOfLicense = async ({
	id,
	initialObligations,
	finalObligations,
}) => {
	const changes = {};
	for (const ob of initialObligations) {
		if (finalObligations.indexOf(ob) === -1) {
			changes[ob] = [
				{
					add: false,
					id,
				},
			];
		}
	}
	for (const ob of finalObligations) {
		if (initialObligations.indexOf(ob) === -1) {
			changes[ob] = [
				{
					add: true,
					id,
				},
			];
		}
	}

	const headers = {};
	if (
		isApiAuthenticated('obligation_maps/obligation/{id}/license', 'patch')
	) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const obligationUpdatePromises = Object.keys(changes).map(id =>
		axios.patch(
			`${import.meta.env.VITE_BASE_URL}/obligation_maps/obligation/${encodeURIComponent(id)}/license`,
			{ map: changes[id] },
			{
				headers,
			},
		),
	);
	await Promise.all(obligationUpdatePromises);
};

export const fetchObligationTypes = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/types`;
	const headers = {};
	if (isApiAuthenticated('obligations/types', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, { headers });
	return response.data;
};

export const postObligationType = async ({ payload }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/types`;
	const headers = {};
	if (isApiAuthenticated('obligations/types', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.post(url, payload, {
		headers,
	});
	return response.data;
};

export const deleteObligationType = async ({ type }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/types/${encodeURIComponent(type)}`;
	const headers = {};
	if (isApiAuthenticated('obligations/types/{type}', 'delete')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.delete(url, {
		headers,
	});
	return response.data;
};

export const fetchObligationCategories = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/categories`;
	const headers = {};
	if (isApiAuthenticated('obligations/categories', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, { headers });
	return response.data;
};

export const postObligationCategory = async ({ payload }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/categories`;
	const headers = {};
	if (isApiAuthenticated('obligations/categories', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.post(url, payload, {
		headers,
	});
	return response.data;
};

export const deleteObligationCategory = async ({ category }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/categories/${encodeURIComponent(category)}`;
	const headers = {};
	if (isApiAuthenticated('obligations/categories/{category}', 'delete')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.delete(url, {
		headers,
	});
	return response.data;
};

export const fetchObligationClassfications = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/classifications`;
	const headers = {};
	if (isApiAuthenticated('obligations/classifications', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const postObligationClassification = async ({ payload }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/classifications`;
	const headers = {};
	if (isApiAuthenticated('obligations/classifications', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.post(url, payload, {
		headers,
	});
	return response.data;
};

export const deleteObligationClassification = async ({ classification }) => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/classifications/${encodeURIComponent(classification)}`;
	const headers = {};
	if (
		isApiAuthenticated(
			'obligations/classifications/{classification}',
			'delete',
		)
	) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.delete(url, {
		headers,
	});

	if (response.status === 204) {
		return true;
	}

	return response.data;
};

export const fetchUserProfile = async token => {
	const url = `${import.meta.env.VITE_BASE_URL}/users/profile`;
	const headers = {};
	if (isApiAuthenticated('users/profile', 'get')) {
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const fetchDashboardData = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/dashboard`;
	const headers = {};
	if (isApiAuthenticated('dashboard', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}
	const response = await axios.get(url, {
		headers,
	});
	return response.data;
};

export const fetchApiAuthSettings = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/apiCollection`;
	const response = await axios.get(url);
	return response.data;
};

export const fetchSimilarObligations = async text => {
	const url = `${import.meta.env.VITE_BASE_URL}/obligations/similarity`;
	const headers = {};

	if (isApiAuthenticated('obligations/similarity', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await axios.post(url, { text }, { headers });
	return response.data;
};

export const fetchSimilarLicenses = async text => {
	const url = `${import.meta.env.VITE_BASE_URL}/licenses/similarity`;
	const headers = {};

	if (isApiAuthenticated('licenses/similarity', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await axios.post(url, { text }, { headers });
	return response.data;
};

export const fetchOidcClients = async () => {
	const url = `${import.meta.env.VITE_BASE_URL}/oidcClients`;

	const headers = {
		accept: 'application/json',
	};

	if (isApiAuthenticated('oidcClients', 'get')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await axios.get(url, { headers });
	return response.data;
};

export const postOidcClient = async data => {
	const url = `${import.meta.env.VITE_BASE_URL}/oidcClients`;

	const headers = {};

	if (isApiAuthenticated('oidcClients', 'post')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await axios.post(url, data, { headers });
	return response.data;
};

export const deleteOidcClient = async data => {
	const url = `${import.meta.env.VITE_BASE_URL}/oidcClients`;

	const headers = {};

	if (isApiAuthenticated('oidcClients', 'delete')) {
		const token = await GetToken();
		headers['Authorization'] = `Bearer ${token}`;
	}

	const response = await axios.delete(url, {
		headers,
		data,
	});
	return response.data;
};
