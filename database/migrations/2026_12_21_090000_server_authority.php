<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Le serveur devient garant de l'économie :
     * - game_saves.guard : budgets de gain (argent, force, niveaux) que la sauvegarde envoyée par le jeu ne peut pas dépasser ;
     * - save_flags : les sauvegardes corrigées (gains impossibles), pour que les admins repèrent les tricheurs ;
     * - arena_entries.max_hp / damage / hit_ms : la vie des combattants de l'arène est comptée par le serveur ;
     * - session_boss_hits.hit_ms : les coups sur le boss géant sont limités dans le temps.
     */
    public function up(): void
    {
        Schema::table('game_saves', function (Blueprint $table) {
            $table->text('guard')->nullable();
        });

        Schema::create('save_flags', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('field', 20);
            $table->double('before');
            $table->double('sent');
            $table->double('kept');
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });

        Schema::table('arena_entries', function (Blueprint $table) {
            $table->unsignedBigInteger('max_hp')->nullable();
            $table->unsignedBigInteger('damage')->default(0);
            $table->unsignedBigInteger('hit_ms')->default(0);
        });

        Schema::table('session_boss_hits', function (Blueprint $table) {
            $table->unsignedBigInteger('hit_ms')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('session_boss_hits', fn (Blueprint $table) => $table->dropColumn('hit_ms'));
        Schema::table('arena_entries', fn (Blueprint $table) => $table->dropColumn(['max_hp', 'damage', 'hit_ms']));
        Schema::dropIfExists('save_flags');
        Schema::table('game_saves', fn (Blueprint $table) => $table->dropColumn('guard'));
    }
};
