<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Les admins peuvent aussi envoyer de la force (pas seulement de l'argent).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->unsignedBigInteger('power')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->dropColumn('power');
        });
    }
};
