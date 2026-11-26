<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Plusieurs îles arènes : chaque combat appartient à une arène (l'île d'origine s'appelle « arene »).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('arena_rounds', function (Blueprint $table) {
            $table->string('world', 40)->default('arene')->after('session_id');
            $table->index(['session_id', 'world', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('arena_rounds', function (Blueprint $table) {
            $table->dropIndex(['session_id', 'world', 'status']);
            $table->dropColumn('world');
        });
    }
};
