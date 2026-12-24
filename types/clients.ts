// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export type Client = {
  id: string;
  client_id: string;
  description: string;
  add_date: string;
};

export type ClientsResponse = {
  data: Client[];
};
