<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Panneaux de classement où un compte n'apparaît pas (choisis par un admin dans le tableau des comptes) :
// liste de noms de panneaux (« power », « gold », « level », « tower », « race_sol »…). Vide = affiché partout.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('board_hide')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('board_hide');
        });
    }
};
