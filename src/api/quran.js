import { Buffer } from "node:buffer";
import axios from "axios";
import { env } from "./../env.js";

const baseUrl = env.QURAN_BASE_URL;
const authUrl = env.QURAN_AUTH_URL;
const clientId = env.QURAN_CLIENT_ID;
const clientSecret = env.QURAN_CLIENT_SECRET;

const tokenCache = {
  accessToken: null,
  expiresAt: 0,
};

async function getAccessToken(forceRefresh = false) {
  const now = Date.now();

  if (!forceRefresh && tokenCache.accessToken && now < tokenCache.expiresAt - 30_000) {
    return tokenCache.accessToken;
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await axios.post(
    `${authUrl}`,
    "grant_type=client_credentials&scope=content",
    {
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    },
  );

  const { access_token, expires_in } = res.data;

  tokenCache.accessToken = access_token;
  tokenCache.expiresAt = now + expires_in * 1000;

  return access_token;
}

export async function forwardRequest(req, res, retry = false) {
  try {
    const token = await getAccessToken(retry);

    // Forward original path + query
    const targetUrl = `${baseUrl}${req.originalUrl}`;

    const response = await axios({
      method: req.method,
      url: targetUrl,
      headers: {
        "x-auth-token": token,
        "x-client-id": clientId,
      },
      data: req.body,
    });

    res.status(response.status).send(response.data);
  }
  catch (err) {
    if (err.response && err.response.status === 401 && !retry) {
      // Token expired → force refresh and retry once
      return forwardRequest(req, res, true);
    }

    if (err.response) {
      res.status(err.response.status).send(err.response.data);
    }
    else {
      res.status(500).send({ error: err.message });
    }
  }
}
