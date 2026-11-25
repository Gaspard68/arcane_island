<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 2.72 : un admin peut aussi RETIRER des choses à un joueur (argent, force, niveaux, armes, animaux, tenues…)
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->boolean('take')->default(false);
        });
        Schema::table('guest_gifts', function (Blueprint $table) {
            $table->boolean('take')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->dropColumn('take');
        });
        Schema::table('guest_gifts', function (Blueprint $table) {
            $table->dropColumn('take');
        });
    }
};
