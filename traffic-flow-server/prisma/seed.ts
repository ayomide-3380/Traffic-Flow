import {
  IncidentType,
  PrismaClient,
  ReportStatus,
  Severity,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existingReports = await prisma.report.count();
  if (existingReports > 0) {
    console.log(
      `Seed skipped: database already contains ${existingReports} report(s).`,
    );
    return;
  }

  const demoUsers = [
    {
      email: 'sarah.k@trafficflow.local',
      name: 'Sarah K.',
      avatar: 'https://i.pravatar.cc/40?img=47',
    },
    {
      email: 'james.o@trafficflow.local',
      name: 'James O.',
      avatar: 'https://i.pravatar.cc/40?img=15',
    },
    {
      email: 'tolu.a@trafficflow.local',
      name: 'Tolu A.',
      avatar: 'https://i.pravatar.cc/40?img=28',
    },
    {
      email: 'marcus.v@trafficflow.local',
      name: 'Marcus V.',
      avatar: 'https://i.pravatar.cc/40?img=8',
    },
    {
      email: 'amaka.t@trafficflow.local',
      name: 'Amaka T.',
      avatar: 'https://i.pravatar.cc/40?img=33',
    },
  ];

  const userMap = new Map<string, string>();
  for (const user of demoUsers) {
    const record = await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        passwordHash: '!seeded-account-disabled!',
      },
      select: { id: true, email: true },
    });
    userMap.set(record.email, record.id);
  }

  const now = Date.now();
  const minutesAgo = (mins: number) => new Date(now - mins * 60_000);

  const report1 = await prisma.report.create({
    data: {
      type: IncidentType.Accident,
      title: 'Multi-vehicle collision on Third Mainland Bridge',
      location: 'Third Mainland Bridge, Adeniji Adele Exit',
      desc: 'Two lanes blocked inbound Lagos Island. Heavy congestion building up from Oworonshoki.',
      latitude: 6.4698,
      longitude: 3.3897,
      affectedRoutes: ['Third Mainland', 'Carter Bridge'],
      severity: Severity.SEVERE,
      status: ReportStatus.Active,
      duration: 'Ongoing',
      delay: '+45 min',
      verified: 12,
      upvotes: 45,
      authorId: userMap.get('sarah.k@trafficflow.local') ?? null,
      createdAt: minutesAgo(2),
      comments: {
        create: [
          {
            userId: userMap.get('sarah.k@trafficflow.local')!,
            text: "Just passed through — it's really bad. Two lanes blocked near Adeniji Adele Exit.",
            createdAt: minutesAgo(1),
          },
          {
            userId: userMap.get('james.o@trafficflow.local')!,
            text: 'LASTMA officers are on scene. Expect at least 45 mins of delay. Take Carter Bridge instead.',
            createdAt: minutesAgo(3),
          },
        ],
      },
    },
  });

  const report2 = await prisma.report.create({
    data: {
      type: IncidentType.Construction,
      title: 'Right lane closed for repaving',
      location: 'Main St Overpass, Downtown',
      desc: 'Expect minor delays. Crews active near Main St overpass.',
      latitude: 6.517,
      longitude: 3.388,
      affectedRoutes: ['Route 7', 'Bypass Rd'],
      severity: Severity.MODERATE,
      status: ReportStatus.Monitoring,
      duration: '3 days',
      delay: '+12 min',
      verified: 5,
      upvotes: 12,
      authorId: userMap.get('tolu.a@trafficflow.local') ?? null,
      createdAt: minutesAgo(15),
      comments: {
        create: [
          {
            userId: userMap.get('tolu.a@trafficflow.local')!,
            text: 'Only the right lane is blocked. Left lane is moving fine.',
            createdAt: minutesAgo(10),
          },
        ],
      },
    },
  });

  await prisma.report.create({
    data: {
      type: IncidentType.Congestion,
      title: 'Heavy congestion on Lekki-Epe Expressway',
      location: 'Lekki-Epe Expressway, km 14',
      desc: 'Slow-moving traffic from Admiralty roundabout to Chevron. Expect 30+ minute delays.',
      latitude: 6.4474,
      longitude: 3.4723,
      affectedRoutes: ['Admiralty Rd', 'Chevron'],
      severity: Severity.SEVERE,
      status: ReportStatus.Active,
      duration: '~1hr 20m',
      delay: '+30 min',
      verified: 8,
      upvotes: 31,
      authorId: userMap.get('marcus.v@trafficflow.local') ?? null,
      createdAt: minutesAgo(22),
      comments: {
        create: [
          {
            userId: userMap.get('marcus.v@trafficflow.local')!,
            text: 'Still ongoing as of 8AM. Plan for extra 30 mins if heading that way.',
            createdAt: minutesAgo(20),
          },
          {
            userId: userMap.get('amaka.t@trafficflow.local')!,
            text: 'Third Mainland is a better alternative right now.',
            createdAt: minutesAgo(25),
          },
        ],
      },
    },
  });

  await prisma.report.create({
    data: {
      type: IncidentType.Breakdown,
      title: 'Stalled vehicle on Third Mainland Bridge',
      location: 'Third Mainland Bridge, southbound',
      desc: 'Vehicle on the shoulder. No lane blockage but rubbernecking slowing traffic.',
      latitude: 6.498,
      longitude: 3.394,
      affectedRoutes: ['Third Mainland'],
      severity: Severity.LOW,
      status: ReportStatus.Monitoring,
      duration: '~20m',
      delay: '+8 min',
      verified: 3,
      upvotes: 7,
      authorId: userMap.get('james.o@trafficflow.local') ?? null,
      createdAt: minutesAgo(38),
    },
  });

  await prisma.report.create({
    data: {
      type: IncidentType.Accident,
      title: 'Minor fender bender — cleared',
      location: 'Victoria Island Ring Road',
      desc: 'All lanes reopened following quick response cleanup.',
      latitude: 6.4281,
      longitude: 3.4219,
      affectedRoutes: ['VI Ring Rd'],
      severity: Severity.LOW,
      status: ReportStatus.Resolved,
      duration: '45m',
      delay: 'Cleared',
      verified: 14,
      upvotes: 19,
      authorId: userMap.get('amaka.t@trafficflow.local') ?? null,
      createdAt: minutesAgo(120),
    },
  });

  console.log(
    `Seeded 5 initial reports and comments (first two: ${report1.id}, ${report2.id}).`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
