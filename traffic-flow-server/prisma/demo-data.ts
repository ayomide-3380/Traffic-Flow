import {
  IncidentType,
  PrismaClient,
  ReportStatus,
  Severity,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';

export const DEMO_USER_EMAIL = 'demo@trafficflow.invalid';
export const DEMO_USER_NAME = 'TrafficFlow Demo';

// Author emails from the previous seed.ts, used by replace-demo-data.ts
export const OLD_SEED_AUTHOR_EMAILS = [
  'sarah.k@trafficflow.local',
  'james.o@trafficflow.local',
  'tolu.a@trafficflow.local',
  'marcus.v@trafficflow.local',
  'amaka.t@trafficflow.local',
];

export const OLD_SEED_REPORT_TITLES = [
  'Multi-vehicle collision on I-95 North',
  'Multi-vehicle collision on Third Mainland Bridge',
  'Right lane closed for repaving',
  'Heavy congestion on Lekki-Epe Expressway',
  'Stalled vehicle on Third Mainland Bridge',
  'Minor fender bender — cleared',
];

interface DemoReportSeed {
  type: IncidentType;
  title: string;
  location: string;
  desc: string;
  latitude: number;
  longitude: number;
  affectedRoutes: string[];
  severity: Severity;
  status: ReportStatus;
  duration: string;
  delay: string;
  verified: number;
  upvotes: number;
  minutesAgo: number;
  comments: { text: string; minutesAgo: number }[];
}

// Note: coordinates are approximate locations around Ibadan, Oyo State
// (city centre is approximately 7.3775, 3.9470).
const IBADAN_DEMO_REPORTS: DemoReportSeed[] = [
  {
    type: IncidentType.Congestion,
    title: 'Heavy evening gridlock near Ring Road',
    location: 'Ring Road, Ibadan',
    desc: 'Slow-moving traffic approaching the Ring Road roundabout from Mobil junction. Expect extended queues during rush hour.',
    latitude: 7.3626,
    longitude: 3.8689,
    affectedRoutes: ['Ring Road', 'Mobil Junction', 'Liberty Road'],
    severity: Severity.SEVERE,
    status: ReportStatus.Active,
    duration: 'Ongoing',
    delay: '+30 min',
    verified: 9,
    upvotes: 24,
    minutesAgo: 8,
    comments: [
      {
        text: 'Sample update: traffic is crawling past the Mobil junction turn-off.',
        minutesAgo: 5,
      },
    ],
  },
  {
    type: IncidentType.Accident,
    title: 'Minor collision slowing Dugbe commercial corridor',
    location: 'Dugbe, Ibadan',
    desc: 'Two vehicles involved near the Dugbe roundabout. One lane partially blocked while drivers merge around the scene.',
    latitude: 7.3902,
    longitude: 3.8789,
    affectedRoutes: ['Dugbe Road', 'Lebanon Street', 'Cocoa House Approach'],
    severity: Severity.MODERATE,
    status: ReportStatus.Active,
    duration: '~45m',
    delay: '+18 min',
    verified: 6,
    upvotes: 15,
    minutesAgo: 20,
    comments: [
      {
        text: 'Sample update: traffic wardens are directing vehicles around the inner lane.',
        minutesAgo: 12,
      },
    ],
  },
  {
    type: IncidentType.Construction,
    title: 'Road maintenance along Challenge junction',
    location: 'Challenge, Ibadan',
    desc: 'Drainage and surface patching in progress near Challenge bus stop. Cones narrow the inbound carriageway to a single lane.',
    latitude: 7.3496,
    longitude: 3.8768,
    affectedRoutes: ['Challenge Road', 'Lagos-Ibadan Approach'],
    severity: Severity.MODERATE,
    status: ReportStatus.Monitoring,
    duration: '2 days',
    delay: '+15 min',
    verified: 5,
    upvotes: 11,
    minutesAgo: 45,
    comments: [],
  },
  {
    type: IncidentType.Congestion,
    title: 'Market-hour build-up at Iwo Road interchange',
    location: 'Iwo Road, Ibadan',
    desc: 'Heavy commercial and commuter traffic backing up around the Iwo Road flyover and interchange exits.',
    latitude: 7.3964,
    longitude: 3.947,
    affectedRoutes: ['Iwo Road', 'Ife Road', 'Ojoo Express'],
    severity: Severity.SEVERE,
    status: ReportStatus.Active,
    duration: '~1hr',
    delay: '+35 min',
    verified: 11,
    upvotes: 29,
    minutesAgo: 14,
    comments: [
      {
        text: 'Sample update: southbound exit toward Ife Road is moving slightly faster.',
        minutesAgo: 7,
      },
    ],
  },
  {
    type: IncidentType.Breakdown,
    title: 'Stalled delivery van cleared near Mokola roundabout',
    location: 'Mokola, Ibadan',
    desc: 'A stalled van on the shoulder briefly slowed traffic descending Mokola hill. All lanes are now open.',
    latitude: 7.4017,
    longitude: 3.8906,
    affectedRoutes: ['Mokola Road', 'UI Road', 'Sango Approach'],
    severity: Severity.LOW,
    status: ReportStatus.Resolved,
    duration: '25m',
    delay: 'Cleared',
    verified: 7,
    upvotes: 14,
    minutesAgo: 95,
    comments: [],
  },
];

export async function ensureDemoUser(prisma: PrismaClient): Promise<{ id: string; email: string; name: string }> {
  const unusablePasswordHash = await bcrypt.hash(
    randomBytes(64).toString('hex'),
    10,
  );

  return prisma.user.upsert({
    where: { email: DEMO_USER_EMAIL },
    update: {},
    create: {
      email: DEMO_USER_EMAIL,
      name: DEMO_USER_NAME,
      avatar: '',
      role: 'SYSTEM',
      passwordHash: unusablePasswordHash,
    },
    select: { id: true, email: true, name: true },
  });
}

export async function seedIbadanDemoData(prisma: PrismaClient): Promise<{
  demoUserId: string;
  createdCount: number;
  skippedCount: number;
  reports: { id: string; title: string; location: string; isDemo: boolean }[];
}> {
  const demoUser = await ensureDemoUser(prisma);
  const now = Date.now();
  const minutesAgo = (mins: number) => new Date(now - mins * 60_000);

  let createdCount = 0;
  let skippedCount = 0;
  const reports: { id: string; title: string; location: string; isDemo: boolean }[] = [];

  for (const item of IBADAN_DEMO_REPORTS) {
    const existing = await prisma.report.findFirst({
      where: {
        isDemo: true,
        authorId: demoUser.id,
        title: item.title,
      },
      select: { id: true, title: true, location: true, isDemo: true },
    });

    if (existing) {
      skippedCount += 1;
      reports.push(existing);
      continue;
    }

    const created = await prisma.report.create({
      data: {
        type: item.type,
        title: item.title,
        location: item.location,
        desc: item.desc,
        latitude: item.latitude,
        longitude: item.longitude,
        affectedRoutes: item.affectedRoutes,
        severity: item.severity,
        status: item.status,
        duration: item.duration,
        delay: item.delay,
        verified: item.verified,
        upvotes: item.upvotes,
        isDemo: true,
        authorId: demoUser.id,
        createdAt: minutesAgo(item.minutesAgo),
        comments:
          item.comments.length > 0
            ? {
                create: item.comments.map((comment) => ({
                  userId: demoUser.id,
                  text: comment.text,
                  createdAt: minutesAgo(comment.minutesAgo),
                })),
              }
            : undefined,
      },
      select: { id: true, title: true, location: true, isDemo: true },
    });

    createdCount += 1;
    reports.push(created);
  }

  return {
    demoUserId: demoUser.id,
    createdCount,
    skippedCount,
    reports,
  };
}
