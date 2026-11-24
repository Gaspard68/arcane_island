<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Multijoueur : sessions (code de partage, publiques au bout d'1 h), présence des joueurs,
     * chat, événements entre joueurs, combats d'arène avec mises et échanges aux tables.
     */
    public function up(): void
    {
        Schema::create('mp_sessions', function (Blueprint $table) {
            $table->id();
            $table->string('name', 40);
            $table->string('code', 8)->unique();
            $table->timestamp('code_expires_at');
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('public_at');
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('mp_session_id')->nullable()->constrained('mp_sessions')->nullOnDelete();
        });

        Schema::create('mp_presence', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('world', 60);
            $table->text('state');
            $table->unsignedBigInteger('seen_at')->index(); // ms
        });

        Schema::create('mp_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('pseudo', 32);
            $table->string('text', 200);
            $table->timestamps();
        });

        Schema::create('mp_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->foreignId('to_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('from_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('type', 20);
            $table->text('payload')->nullable();
            $table->timestamps();
        });

        Schema::create('mp_trades', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->unsignedSmallInteger('table_no');
            $table->foreignId('a_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('b_id')->constrained('users')->cascadeOnDelete();
            $table->text('a_offer')->nullable();
            $table->text('b_offer')->nullable();
            $table->boolean('a_ok')->default(false);
            $table->boolean('b_ok')->default(false);
            $table->string('status', 10)->default('open'); // open, done, cancelled
            $table->boolean('a_applied')->default(false);
            $table->boolean('b_applied')->default(false);
            $table->timestamps();
        });

        Schema::create('arena_rounds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->string('status', 10)->default('waiting'); // waiting, fighting, done, cancelled
            $table->unsignedBigInteger('starts_at')->nullable(); // ms
            $table->foreignId('winner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('arena_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('round_id')->constrained('arena_rounds')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->text('stake');
            $table->boolean('alive')->default(true);
            $table->string('result', 10)->nullable(); // refund, win, lose
            $table->boolean('claimed')->default(false);
            $table->timestamps();
        });

        Schema::table('market_listings', function (Blueprint $table) {
            $table->foreignId('session_id')->nullable()->constrained('mp_sessions')->cascadeOnDelete();
            $table->boolean('returned')->default(false); // objet rendu au vendeur après retrait
        });
    }

    public function down(): void
    {
        Schema::table('market_listings', function (Blueprint $table) {
            $table->dropConstrainedForeignId('session_id');
            $table->dropColumn('returned');
        });
        Schema::dropIfExists('arena_entries');
        Schema::dropIfExists('arena_rounds');
        Schema::dropIfExists('mp_trades');
        Schema::dropIfExists('mp_events');
        Schema::dropIfExists('mp_messages');
        Schema::dropIfExists('mp_presence');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('mp_session_id');
        });
        Schema::dropIfExists('mp_sessions');
    }
};
