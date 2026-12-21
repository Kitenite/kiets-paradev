CREATE TYPE "chats"."app_approval_status" AS ENUM('pending', 'approved', 'denied', 'expired');--> statement-breakpoint
CREATE TABLE "chats"."app_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"asked_by_user_id" uuid,
	"turn_id" uuid,
	"question_id" uuid,
	"app" text NOT NULL,
	"tool" text NOT NULL,
	"tool_title" text,
	"arguments" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "chats"."app_approval_status" DEFAULT 'pending' NOT NULL,
	"always" boolean DEFAULT false NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chats"."agents" ADD COLUMN "plugin_levels" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "auth"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "chats"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "chats"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_asked_by_user_id_users_id_fk" FOREIGN KEY ("asked_by_user_id") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_turn_id_turns_id_fk" FOREIGN KEY ("turn_id") REFERENCES "chats"."turns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "chats"."questions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chats"."app_approvals" ADD CONSTRAINT "app_approvals_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_approvals_question_idx" ON "chats"."app_approvals" USING btree ("question_id") WHERE "chats"."app_approvals"."question_id" is not null;--> statement-breakpoint
CREATE INDEX "app_approvals_agent_status_idx" ON "chats"."app_approvals" USING btree ("agent_id","status");--> statement-breakpoint
CREATE INDEX "app_approvals_group_idx" ON "chats"."app_approvals" USING btree ("group_id");