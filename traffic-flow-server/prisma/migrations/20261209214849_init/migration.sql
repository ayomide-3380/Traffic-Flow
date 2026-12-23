-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'Urban Intelligence Operator',
    "plan" TEXT NOT NULL DEFAULT 'Pro Member',
    "avatar" TEXT NOT NULL DEFAULT 'https://i.pravatar.cc/120?img=8',
    "mapStyle" TEXT NOT NULL DEFAULT 'Vector Terrain',
    "pushNotifs" BOOLEAN NOT NULL DEFAULT true,
    "delayThresh" INTEGER NOT NULL DEFAULT 15,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
