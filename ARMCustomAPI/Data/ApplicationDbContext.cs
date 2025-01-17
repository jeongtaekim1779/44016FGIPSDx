using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<ConsistencyTagDocRel>().HasNoKey();
            modelBuilder.Entity<FGIP_CONSISTENCY_TAG_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE });
        }

        public DbSet<FGIP_CONSISTENCY_TAG_DETAILS> FGIP_CONSISTENCY_TAG_DETAILS { get; set; }
        public DbSet<FGIP_CONSISTENCY_TAG_SUMMARY> FGIP_CONSISTENCY_TAG_SUMMARY { get; set; }
        public DbSet<ConsistencyTagDocRel> ConsistencyTagDocRel { get; set; }
    }
}
