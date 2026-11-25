<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Les admins peuvent aussi envoyer des objets (armes…) aux joueurs.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->text('items')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->dropColumn('items');
        });
    }
};
