import { and, asc, desc, eq, gte, ne, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../db/index.js';
import { appointments, doctors, patients } from '../../db/schema.js';
import { authenticate } from '../../middleware/authenticate.js';
import { formatTime12Hour, getClinicToday } from '../../utils/timezone.js';
import { getClinicSettings } from '../settings/settings.service.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/summary', async (req, res, next) => {
  try {
    const settings = await getClinicSettings();
    const today = getClinicToday(settings.clinicTimezone);
    const user = req.user!;

    if (user.role === 'patient') {
      const pRows = await db
        .select({ id: patients.id, mrn: patients.mrn, fullName: patients.fullName })
        .from(patients)
        .where(eq(patients.userId, user.id))
        .limit(1);

      const patient = pRows[0];
      if (!patient) {
        res.json({
          role: 'patient',
          timezone: settings.clinicTimezone,
          clinicName: settings.clinicName,
          today,
          totalVisits: 0,
          upcomingCount: 0,
          nextAppointment: null,
          recentVisits: [],
        });
        return;
      }

      const [totalRows, upcomingRows, recentRows] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(appointments)
          .where(eq(appointments.patientId, patient.id)),
        db
          .select({
            id: appointments.id,
            doctorId: appointments.doctorId,
            doctorName: doctors.name,
            doctorSpecialty: doctors.specialty,
            roomNumber: doctors.roomNumber,
            appointmentDate: appointments.appointmentDate,
            tokenNumber: appointments.tokenNumber,
            slotTime: appointments.slotTime,
            status: appointments.status,
          })
          .from(appointments)
          .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
          .where(
            and(
              eq(appointments.patientId, patient.id),
              gte(appointments.appointmentDate, today),
              orActiveBooked(),
            ),
          )
          .orderBy(asc(appointments.appointmentDate), asc(appointments.tokenNumber))
          .limit(5),
        db
          .select({
            id: appointments.id,
            doctorName: doctors.name,
            doctorSpecialty: doctors.specialty,
            appointmentDate: appointments.appointmentDate,
            tokenNumber: appointments.tokenNumber,
            slotTime: appointments.slotTime,
            status: appointments.status,
          })
          .from(appointments)
          .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
          .where(eq(appointments.patientId, patient.id))
          .orderBy(desc(appointments.appointmentDate), desc(appointments.createdAt))
          .limit(5),
      ]);

      const formatItem = <T extends { tokenNumber: number; slotTime: string }>(row: T) => ({
        ...row,
        tokenLabel: `T-${String(row.tokenNumber).padStart(3, '0')}`,
        formattedTime: formatTime12Hour(row.slotTime),
      });

      res.json({
        role: 'patient',
        timezone: settings.clinicTimezone,
        clinicName: settings.clinicName,
        today,
        totalVisits: totalRows[0]?.count ?? 0,
        upcomingCount: upcomingRows.length,
        nextAppointment: upcomingRows[0] ? formatItem(upcomingRows[0]) : null,
        recentVisits: recentRows.map(formatItem),
      });
      return;
    }

    // Admin / Staff operational dashboard summary
    const [todayCounts, activeDoctorsRow, queueRows, recentRows] = await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          checkedIn: sql<number>`count(*) filter (where ${appointments.status} = 'CHECKED_IN')::int`,
          waiting: sql<number>`count(*) filter (where ${appointments.status} = 'BOOKED')::int`,
          completed: sql<number>`count(*) filter (where ${appointments.status} = 'COMPLETED')::int`,
          cancelled: sql<number>`count(*) filter (where ${appointments.status} = 'CANCELLED')::int`,
        })
        .from(appointments)
        .where(eq(appointments.appointmentDate, today)),
      db
        .select({
          active: sql<number>`count(*) filter (where ${doctors.isActive} = true)::int`,
          total: sql<number>`count(*)::int`,
        })
        .from(doctors),
      db
        .select({
          id: appointments.id,
          patientName: patients.fullName,
          doctorName: doctors.name,
          doctorSpecialty: doctors.specialty,
          tokenNumber: appointments.tokenNumber,
          slotTime: appointments.slotTime,
          status: appointments.status,
          checkedInAt: appointments.checkedInAt,
        })
        .from(appointments)
        .innerJoin(patients, eq(appointments.patientId, patients.id))
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .where(
          and(
            eq(appointments.appointmentDate, today),
            ne(appointments.status, 'CANCELLED'),
            ne(appointments.status, 'COMPLETED'),
          ),
        )
        .orderBy(
          sql`case when ${appointments.status} = 'CHECKED_IN' then 0 else 1 end`,
          asc(appointments.tokenNumber),
        )
        .limit(8),
      db
        .select({
          id: appointments.id,
          patientName: patients.fullName,
          doctorName: doctors.name,
          appointmentDate: appointments.appointmentDate,
          tokenNumber: appointments.tokenNumber,
          slotTime: appointments.slotTime,
          status: appointments.status,
          createdAt: appointments.createdAt,
        })
        .from(appointments)
        .innerJoin(patients, eq(appointments.patientId, patients.id))
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .orderBy(desc(appointments.createdAt))
        .limit(6),
    ]);

    const formatRow = <T extends { tokenNumber: number; slotTime: string }>(row: T) => ({
      ...row,
      tokenLabel: `T-${String(row.tokenNumber).padStart(3, '0')}`,
      formattedTime: formatTime12Hour(row.slotTime),
    });

    res.json({
      role: user.role,
      timezone: settings.clinicTimezone,
      clinicName: settings.clinicName,
      today,
      kpis: {
        todayTotal: todayCounts[0]?.total ?? 0,
        checkedIn: todayCounts[0]?.checkedIn ?? 0,
        waitingQueue: todayCounts[0]?.waiting ?? 0,
        completed: todayCounts[0]?.completed ?? 0,
        cancelled: todayCounts[0]?.cancelled ?? 0,
        activeDoctors: activeDoctorsRow[0]?.active ?? 0,
        totalDoctors: activeDoctorsRow[0]?.total ?? 0,
      },
      queueLane: queueRows.map(formatRow),
      recentBookings: recentRows.map(formatRow),
    });
  } catch (err) {
    next(err);
  }
});

function orActiveBooked() {
  return sql`${appointments.status} IN ('BOOKED', 'CHECKED_IN')`;
}
