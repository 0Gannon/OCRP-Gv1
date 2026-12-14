import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createOpsRouter } from './server/opsRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '1mb' }));
app.use('/api/ops', createOpsRouter());

// Initialize GoogleGenAI strictly server-side
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Endpoint: AI Smart Search Router
app.post('/api/gemini/search-router', async (req, res) => {
  const { query, role = 'Guest', history = [] } = req.body;

  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: 'Query parameter is required' });
  }

  // Fallback heuristic if API key is absent or Gemini call fails
  const getFallbackRoute = (text: string, currentRole: string) => {
    const lower = text.toLowerCase();
    if (
      lower.includes('lock') ||
      lower.includes('noise') ||
      lower.includes('thermostat') ||
      lower.includes('smart') ||
      lower.includes('wifi') ||
      lower.includes('sensor') ||
      lower.includes('install') ||
      lower.includes('camera')
    ) {
      return {
        intent: 'SMART_TECH',
        categoryTitle: 'Smart Home & Rental Tech',
        summary: `I've routed your inquiry to our Smart Rental Automation department. We specialize in coastal-grade keyless locks, noise monitors, and energy-saving thermostats tailored for Ocean City rentals.`,
        recommendedTab: 'smart-tech',
        filterCriteria: { techFocus: true },
        suggestedNextSteps: [
          'View Keyless Entry Packages',
          'Explore Party & Noise Prevention Sensors',
          'Schedule Ocean City On-Site Installation',
        ],
      };
    }

    if (
      lower.includes('commission') ||
      lower.includes('manage') ||
      lower.includes('owner') ||
      lower.includes('clean') ||
      lower.includes('revenue') ||
      lower.includes('payout') ||
      lower.includes('onboard') ||
      lower.includes('property management')
    ) {
      return {
        intent: 'OWNER_SERVICES',
        categoryTitle: 'Property Owner & Management Services',
        summary: `Welcome! OC Rental Pro provides premier full-service coastal management with transparent commission, 24/7 guest care, local turnover crews, and direct channel sync.`,
        recommendedTab: 'owners-portal',
        filterCriteria: { ownerServices: true },
        suggestedNextSteps: [
          'Calculate Your Rental Income Potential',
          'Explore Full-Service vs Co-Hosting Plans',
          'Schedule a Free Property Walkthrough',
        ],
      };
    }

    if (
      lower.includes('restaurant') ||
      lower.includes('eat') ||
      lower.includes('crab') ||
      lower.includes('boardwalk') ||
      lower.includes('dog') ||
      lower.includes('parking') ||
      lower.includes('bar') ||
      lower.includes('sunset') ||
      lower.includes('guide') ||
      lower.includes('pony') ||
      lower.includes('assateague')
    ) {
      return {
        intent: 'LOCAL_GUIDE',
        categoryTitle: 'Ocean City Local Coastal Guide',
        summary: `Here are our insider Ocean City recommendations—from the best bayfront sunsets at Macky's & Fager's to steamed crabs at Higgins and boardwalk secrets!`,
        recommendedTab: 'local-guide',
        filterCriteria: { guideSection: 'dining-activities' },
        suggestedNextSteps: [
          'Top 10 Ocean City Steamed Crab Houses',
          'Best Boardwalk Treats & Tram Tips',
          'Dog-Friendly Beaches & Assateague Day Trip',
        ],
      };
    }

    // Default to Property Search
    return {
      intent: 'PROPERTY_SEARCH',
      categoryTitle: 'Ocean City Vacation Rental Search',
      summary: `I found premier vacation rentals in Ocean City, MD matching your inquiry. Browse our curated oceanfront condos, bayfront villas, and boardwalk retreats.`,
      recommendedTab: 'listings',
      filterCriteria: {
        bedrooms: lower.includes('3') ? 3 : lower.includes('4') ? 4 : lower.includes('2') ? 2 : undefined,
        location: lower.includes('midtown') ? 'Midtown' : lower.includes('boardwalk') ? 'Boardwalk' : lower.includes('north') ? 'North OC' : lower.includes('pines') ? 'Ocean Pines' : undefined,
      },
      suggestedNextSteps: [
        'Filter by Oceanfront Balcony',
        'Check Real-Time Availability & Instant Booking',
        'Ask the Host a Specific Question',
      ],
    };
  };

  try {
    if (!apiKey) {
      const fallback = getFallbackRoute(query, role);
      return res.json({
        ...fallback,
        aiGenerated: false,
        source: 'local-rule-engine',
      });
    }

    const systemPrompt = `You are the AI Concierge and Smart Search Router for "OC Rental Pro", the premier vacation rental management and smart coastal home technology firm based in Ocean City, MD (covering Ocean City, Ocean Pines, Fenwick Island, Bethany Beach, and West OC).
The user is currently browsing the platform. Current user role: ${role}.
Recent search memory/history: ${JSON.stringify(history.slice(-3))}.

Analyze the user's query and classify it into one of these intents:
1. "PROPERTY_SEARCH": Seeking a vacation rental, bedrooms, dates, oceanfront, pool, pet-friendly, location (Boardwalk, Midtown, North OC, Bayfront, Ocean Pines).
2. "SMART_TECH": Inquiring about keyless smart locks, noise/party prevention monitors (Minut), smart thermostats (Ecobee), mesh WiFi, water leak detectors, sales, and local installation services.
3. "OWNER_SERVICES": Property owners asking about management fees, commissions, revenue estimates, cleaning operations, onboarding a property, or owner portals.
4. "LOCAL_GUIDE": Questions about Ocean City restaurants, crabs, boardwalk, bars (Seacrets, Fager's Island), beach regulations, parking, events (White Marlin Open, Sunfest).
5. "HOST_INQUIRY": Specific guest questions about check-in times (4 PM), check-out (10 AM), linen service, parking permits, house rules, or booking questions.

Respond in strictly valid JSON format with this structure:
{
  "intent": "PROPERTY_SEARCH" | "SMART_TECH" | "OWNER_SERVICES" | "LOCAL_GUIDE" | "HOST_INQUIRY",
  "categoryTitle": "Short friendly category label",
  "summary": "1-3 sentences direct, helpful answer addressing the user's specific request with warm Ocean City hospitality",
  "recommendedTab": "listings" | "smart-tech" | "owners-portal" | "local-guide" | "booking-management",
  "filterCriteria": {
    "bedrooms"?: number,
    "location"?: string,
    "oceanfront"?: boolean,
    "petFriendly"?: boolean,
    "pool"?: boolean
  },
  "suggestedNextSteps": ["Prompt 1", "Prompt 2", "Prompt 3"]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `User Query: "${query}"`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '';
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = getFallbackRoute(query, role);
    }

    return res.json({
      ...parsed,
      aiGenerated: true,
      source: 'gemini-3.8-flash',
    });
  } catch (err: any) {
    console.error('Gemini search router error:', err?.message || err);
    const fallback = getFallbackRoute(query, role);
    return res.json({
      ...fallback,
      aiGenerated: false,
      source: 'fallback-on-error',
    });
  }
});

// Endpoint: Multi-channel Sync Simulator / Webhook Status
app.post('/api/sync/channels', (req, res) => {
  const { channel = 'ALL' } = req.body;
  const channels = ['Airbnb', 'VRBO', 'Booking.com', 'Expedia', 'OC Rental Pro Direct'];
  
  const results = channels.map((c) => ({
    name: c,
    status: 'Synced',
    latencyMs: Math.floor(120 + Math.random() * 250),
    syncedReservationsCount: Math.floor(14 + Math.random() * 8),
    lastSyncTimestamp: new Date().toISOString(),
    iCalStatus: 'Healthy',
    twoWayApi: 'Active (PMS Webhook 2.0)',
  }));

  return res.json({
    success: true,
    channelRequested: channel,
    syncTimestamp: new Date().toISOString(),
    channels: results,
    totalBlockedDatesUpdated: Math.floor(3 + Math.random() * 5),
  });
});

// Dev vs Production Vite Middleware
async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`OC Rental Pro server running at http://0.0.0.0:${port} [${isProduction ? 'PROD' : 'DEV'}]`);
  });
}

startServer();
