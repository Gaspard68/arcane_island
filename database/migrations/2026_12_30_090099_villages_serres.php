<?php

use App\Http\Controllers\VillageController;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Les villages déjà créés : les maisons du bord se rapprochent du centre, pour que l'île ait la taille de ses habitants. */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('villages')->orderBy('id')->pluck('id')->each(fn ($id) => DB::transaction(fn () => VillageController::tighten((int) $id)));
    }

    /** Les nouvelles places restent valables : rien à défaire. */
    public function down(): void {}
};
