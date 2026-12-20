<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.214 : outils des admins : geler un joueur, avertissements, notes, sauvegardes d'avant, événements programmés. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->timestamp('frozen_until')->nullable();
            $t->string('frozen_reason', 300)->nullable();
            $t->string('frozen_by', 32)->nullable();
        });
        Schema::create('player_warnings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $t->unsignedSmallInteger('n');
            $t->string('reason', 300);
            $t->string('by', 32);
            $t->timestamp('seen_at')->nullable();
            $t->timestamps();
        });
        Schema::create('admin_notes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $t->string('author', 32);
            $t->string('text', 1000);
            $t->timestamps();
        });
        Schema::create('save_snapshots', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $t->longText('data');
            $t->unsignedBigInteger('saved_at');
            $t->unsignedInteger('level')->default(1);
            $t->double('gold')->default(0);
            $t->string('note', 40)->nullable();
            $t->timestamp('created_at')->nullable()->index();
            $t->index(['user_id', 'created_at']);
        });
        Schema::create('scheduled_events', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60);
            $t->string('message', 300)->nullable();
            $t->string('effects', 200); // xp2,or2,dores,etoiles,feux
            $t->unsignedInteger('gift')->default(0);
            $t->unsignedInteger('duration_min');
            $t->unsignedBigInteger('once_at')->nullable(); // une fois : début (ms)
            $t->string('days', 20)->nullable(); // officiel : jours de la semaine (0 = dimanche … 6 = samedi)
            $t->unsignedTinyInteger('hour')->default(0); // heure de Paris
            $t->unsignedTinyInteger('minute')->default(0);
            $t->string('created_by', 32);
            $t->timestamps();
        });
        Schema::create('event_claims', function (Blueprint $t) {
            $t->id();
            $t->foreignId('event_id')->constrained('scheduled_events')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $t->unsignedBigInteger('start_ms');
            $t->timestamps();
            $t->unique(['event_id', 'user_id', 'start_ms']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_claims');
        Schema::dropIfExists('scheduled_events');
        Schema::dropIfExists('save_snapshots');
        Schema::dropIfExists('admin_notes');
        Schema::dropIfExists('player_warnings');
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn(['frozen_until', 'frozen_reason', 'frozen_by']);
        });
    }
};
