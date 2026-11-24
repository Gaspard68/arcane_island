<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Le code de session change toutes les 15 min : l'ancien code reste valable
     * encore 15 min, pour qu'un ami qui vient de le recevoir puisse quand même rejoindre.
     */
    public function up(): void
    {
        Schema::table('mp_sessions', function (Blueprint $table) {
            $table->string('prev_code', 8)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('mp_sessions', function (Blueprint $table) {
            $table->dropIndex(['prev_code']);
            $table->dropColumn('prev_code');
        });
    }
};
