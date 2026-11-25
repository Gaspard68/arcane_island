<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 2.70 : la position d'un invité observé est gardée en base (plus fiable que le cache du serveur)
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->text('live')->nullable();
            $table->unsignedBigInteger('live_t')->nullable(); // en millisecondes
        });
    }

    public function down(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->dropColumn(['live', 'live_t']);
        });
    }
};
