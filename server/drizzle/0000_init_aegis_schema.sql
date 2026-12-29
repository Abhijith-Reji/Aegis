CREATE TYPE "public"."appointment_status" AS ENUM('BOOKED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."day_of_week" AS ENUM('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN');--> statement-breakpoint
CREATE TYPE "public"."patient_gender" AS ENUM('male', 'female', 'other', 'prefer_not_to_say');--> statement-breakpoint
CREATE TYPE "public"."holiday_scope" AS ENUM('clinic', 'doctor');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'staff', 'patient');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TABLE "appointments" (
	"appointment_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"appointment_date" date NOT NULL,
	"token_number" integer NOT NULL,
	"slot_time" time NOT NULL,
	"status" "appointment_status" DEFAULT 'BOOKED' NOT NULL,
	"notes" text,
	"checked_in_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	"booked_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_token_positive_chk" CHECK ("appointments"."token_number" >= 1)
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"log_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action" text NOT NULL,
	"actor_user_id" uuid,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"summary" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doctors" (
	"doctor_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"doctor_name" text NOT NULL,
	"specialization" text NOT NULL,
	"qualifications" text DEFAULT '' NOT NULL,
	"room_number" text DEFAULT '' NOT NULL,
	"consultation_fee" integer DEFAULT 0 NOT NULL,
	"interval_minutes" integer DEFAULT 15 NOT NULL,
	"max_tokens_per_session" integer DEFAULT 20 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctors_interval_positive_chk" CHECK ("doctors"."interval_minutes" >= 5 AND "doctors"."interval_minutes" <= 180),
	CONSTRAINT "doctors_max_tokens_positive_chk" CHECK ("doctors"."max_tokens_per_session" >= 1 AND "doctors"."max_tokens_per_session" <= 200),
	CONSTRAINT "doctors_fee_non_negative_chk" CHECK ("doctors"."consultation_fee" >= 0)
);
--> statement-breakpoint
CREATE TABLE "holiday_blocks" (
	"block_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" "holiday_scope" NOT NULL,
	"doctor_id" uuid,
	"blocked_date" date NOT NULL,
	"reason" text NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "holiday_scope_doctor_chk" CHECK (("holiday_blocks"."scope" = 'clinic' AND "holiday_blocks"."doctor_id" IS NULL) OR ("holiday_blocks"."scope" = 'doctor' AND "holiday_blocks"."doctor_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"patient_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mrn" text NOT NULL,
	"user_id" uuid,
	"patient_name" text NOT NULL,
	"mobile_number" text NOT NULL,
	"email" text,
	"dob" date,
	"gender" "patient_gender",
	"blood_group" text,
	"address" text,
	"emergency_contact_name" text,
	"emergency_contact_relation" text,
	"emergency_contact_phone" text,
	"medical_notes" text,
	"marital_status" text,
	"occupation" text,
	"nationality" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patients_mrn_unique" UNIQUE("mrn"),
	CONSTRAINT "patients_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "schedules" (
	"schedule_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"doctor_id" uuid NOT NULL,
	"day_of_week" "day_of_week" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"break_start_time" time,
	"break_end_time" time,
	"interval_minutes" integer,
	"token_limit" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedules_time_range_chk" CHECK ("schedules"."start_time" < "schedules"."end_time"),
	CONSTRAINT "schedules_break_pair_chk" CHECK (("schedules"."break_start_time" IS NULL AND "schedules"."break_end_time" IS NULL) OR ("schedules"."break_start_time" IS NOT NULL AND "schedules"."break_end_time" IS NOT NULL AND "schedules"."break_start_time" < "schedules"."break_end_time" AND "schedules"."break_start_time" >= "schedules"."start_time" AND "schedules"."break_end_time" <= "schedules"."end_time")),
	CONSTRAINT "schedules_interval_chk" CHECK ("schedules"."interval_minutes" IS NULL OR ("schedules"."interval_minutes" >= 5 AND "schedules"."interval_minutes" <= 180)),
	CONSTRAINT "schedules_token_limit_chk" CHECK ("schedules"."token_limit" IS NULL OR ("schedules"."token_limit" >= 1 AND "schedules"."token_limit" <= 200))
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"setting_key" text PRIMARY KEY NOT NULL,
	"setting_value" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"updated_by_user_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"user_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_email_lowercase_chk" CHECK ("users"."email" = LOWER("users"."email"))
);
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_patients_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("patient_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_doctor_id_doctors_doctor_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctors"("doctor_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_booked_by_user_id_users_user_id_fk" FOREIGN KEY ("booked_by_user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holiday_blocks" ADD CONSTRAINT "holiday_blocks_doctor_id_doctors_doctor_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctors"("doctor_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holiday_blocks" ADD CONSTRAINT "holiday_blocks_created_by_user_id_users_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_doctor_id_doctors_doctor_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctors"("doctor_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_user_id_users_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_active_token_unique" ON "appointments" USING btree ("doctor_id","appointment_date","token_number") WHERE "appointments"."status" <> 'CANCELLED';--> statement-breakpoint
CREATE INDEX "appointments_doctor_date_idx" ON "appointments" USING btree ("doctor_id","appointment_date");--> statement-breakpoint
CREATE INDEX "appointments_patient_date_idx" ON "appointments" USING btree ("patient_id","appointment_date");--> statement-breakpoint
CREATE INDEX "appointments_status_date_idx" ON "appointments" USING btree ("status","appointment_date");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX "doctors_active_specialty_idx" ON "doctors" USING btree ("is_active","specialization");--> statement-breakpoint
CREATE UNIQUE INDEX "holiday_clinic_date_unique" ON "holiday_blocks" USING btree ("blocked_date") WHERE "holiday_blocks"."scope" = 'clinic';--> statement-breakpoint
CREATE UNIQUE INDEX "holiday_doctor_date_unique" ON "holiday_blocks" USING btree ("doctor_id","blocked_date") WHERE "holiday_blocks"."scope" = 'doctor';--> statement-breakpoint
CREATE INDEX "holiday_blocks_date_idx" ON "holiday_blocks" USING btree ("blocked_date");--> statement-breakpoint
CREATE INDEX "patients_name_idx" ON "patients" USING btree ("patient_name");--> statement-breakpoint
CREATE INDEX "patients_phone_idx" ON "patients" USING btree ("mobile_number");--> statement-breakpoint
CREATE UNIQUE INDEX "schedules_doctor_day_unique" ON "schedules" USING btree ("doctor_id","day_of_week");--> statement-breakpoint
CREATE INDEX "users_role_status_idx" ON "users" USING btree ("role","status");