<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Fin des duplications :
 * - game_saves.led : numéro du dernier paiement du joueur (une partie d'avant ce paiement n'est plus acceptée) ;
 * - mp_trades.a_led / b_led : le même numéro pour chacun des deux joueurs d'un échange ;
 * - week_claims : primes de la semaine déjà prises, gardées par joueur (même s'il change de guilde ou de village).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_saves', fn (Blueprint $t) => $t->unsignedBigInteger('led')->default(0));
        Schema::table('mp_trades', function (Blueprint $t) {
            $t->unsignedBigInteger('a_led')->nullable();
            $t->unsignedBigInteger('b_led')->nullable();
        });
        Schema::create('week_claims', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 12);
            $t->unsignedInteger('week');
            $t->timestamps();
            $t->unique(['user_id', 'kind', 'week']);
        });
        // les primes déjà prises cette semaine restent prises
        foreach (['guilde' => 'guild_members', 'village' => 'village_members'] as $kind => $table) {
            foreach (DB::table($table)->where('claimed_week', '>', 0)->get(['user_id', 'claimed_week']) as $m) {
                DB::table('week_claims')->insert(['user_id' => $m->user_id, 'kind' => $kind, 'week' => $m->claimed_week, 'created_at' => now(), 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('week_claims');
        Schema::table('mp_trades', fn (Blueprint $t) => $t->dropColumn(['a_led', 'b_led']));
        Schema::table('game_saves', fn (Blueprint $t) => $t->dropColumn('led'));
    }
};
